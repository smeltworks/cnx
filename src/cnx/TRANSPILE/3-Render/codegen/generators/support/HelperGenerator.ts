/**
 * Helper function generators for overflow-safe arithmetic and safe division.
 * Extracted from CodeGenerator.ts.
 *
 * Portability note: Uses __builtin_add_overflow, __builtin_sub_overflow, and
 * __builtin_mul_overflow intrinsics (GCC 5+, Clang 3.4+). cnx targets embedded
 * systems using arm-none-eabi-gcc, so these are available. MSVC is not supported.
 *
 * Issue #707: Refactored to use OverflowHelperTemplates for reduced duplication.
 */
import TYPE_MAP from "../../../../2-Plan/types/TYPE_MAP";
import SafeDivisionTypes from "../../../../2-Plan/SafeDivisionTypes";
import OverflowHelperTemplates from "./OverflowHelperTemplates";
import SaturatingCast from "../../helpers/SaturatingCast";
import CppModeHelper from "../../../../2-Plan/CppModeHelper";
import ReservedCnxName from "../../../../../utils/ReservedCnxName";
import LengthProperty from "../../../../../utils/LengthProperty";
import ComplianceAnnotations from "../../../../2-Plan/ComplianceAnnotations";
import type IPlannedSafeDivision from "../../../../../types/IPlannedSafeDivision";
import type IPlannedOverflowHelper from "../../../../../types/IPlannedOverflowHelper";

/**
 * Generate a safe arithmetic helper function (div or mod).
 * Extracted to eliminate duplication between safe_div and safe_mod generation.
 */
const generateSafeArithmeticHelper = (
  helper: IPlannedSafeDivision,
): string[] => {
  const cType = helper.operandType;
  const divisorType = helper.divisorType;
  // #1790: a signed quotient goes through ADR-044's helper, so MIN / -1 gives
  // what `/` gives rather than trapping
  const opSymbol = helper.operation === "div" ? "/" : "%";
  const reduction = helper.reduction;
  // ADR-044 (#2602): a `wrap` reduction computes the division itself
  const quotient =
    reduction?.ofOperands === true
      ? `${reduction.helper}(numerator, divisor, low, high)`
      : helper.inner !== null
        ? `${helper.inner}(numerator, divisor)`
        : helper.divisorLimit === null
          ? `numerator ${opSymbol} divisor`
          : `numerator ${opSymbol} (${cType})divisor`;
  const parameters = [
    `${cType}* output`,
    `${cType} numerator`,
    `${divisorType} divisor`,
    `${cType} defaultValue`,
    ...boundParameters(helper),
  ];
  return [
    ...boundsNote(helper),
    `static inline ${SafeDivisionTypes.RESULT_C_TYPE} ${helper.name}(${parameters.join(", ")}) {`,
    `    if (divisor == 0) {`,
    `        *output = defaultValue;`,
    `        return true;  // Error occurred`,
    `    }`,
    ...unsignedPastType(helper),
    `    *output = ${intoBounds(helper, quotient)};`,
    `    return false;  // Success`,
    `}`,
    "",
  ];
};

/**
 * ADR-044 (#2602): the bounds a helper takes after the default: its
 * operands' shared bounds, which it reduces the quotient into, then its
 * output's, which it narrows the result into
 */
const boundParameters = (helper: IPlannedSafeDivision): string[] => {
  const cType = helper.operandType;
  return [
    ...(helper.reduction === null ? [] : [`${cType} low`, `${cType} high`]),
    ...(helper.narrowing === null
      ? []
      : [`${cType} outputLow`, `${cType} outputHigh`]),
  ];
};

/**
 * ADR-044 (#2602): `value`, a quotient or remainder, as `out <- n / d`
 * stores it: narrowed by a `clamp` reduction into the operands' bounds (a
 * `wrap` one computed it already), then into the output's
 */
const intoBounds = (helper: IPlannedSafeDivision, value: string): string => {
  const reduction = helper.reduction;
  const reduced =
    reduction === null || reduction.ofOperands
      ? value
      : `${reduction.helper}(${value}, low, high)`;
  return helper.narrowing === null
    ? reduced
    : `${helper.narrowing}(${reduced}, outputLow, outputHigh)`;
};

/**
 * ADR-044 (#2602): the note above a helper that keeps its output inside
 * bounds, which says where each pair of them comes from
 */
const boundsNote = (helper: IPlannedSafeDivision): string[] => {
  const steps = [
    ...(helper.reduction === null
      ? []
      : ["reduced into the numerator's and divisor's bounds, low to high"]),
    ...(helper.narrowing === null
      ? []
      : ["narrowed into the output's bounds, outputLow to outputHigh"]),
  ];
  if (steps.length === 0) return [];
  return [
    `/* ADR-044 / Issue #2602: the result is stored as out <- n ${helper.operation === "div" ? "/" : "%"} d stores it: ${steps.join(", then ")}. The default arrives inside the output's bounds. */`,
  ];
};

/**
 * #2415: an unsigned divisor past the type is larger than the numerator, so
 * the quotient is 0 and the remainder the numerator. Answered by comparison,
 * so the division stays in the type's own width, as ADR-044's signed helpers'
 * does (#1790 review: no 64-bit library division on the embedded targets).
 * The emitted comment lets an auditor trace the guard and the narrowing cast
 * after it to that rule.
 */
const unsignedPastType = (helper: IPlannedSafeDivision): string[] => {
  if (helper.divisorLimit === null) return [];
  return [
    "    /* ADR-044 / Issue #2415: the divisor is the WIDER type (Issue #94), so a value past",
    "       the type reaches here whole. It exceeds every numerator: the quotient is 0 and the",
    "       remainder the numerator. Below it the divisor fits, so the cast after this is exact",
    "       and the division stays in the type's own width. */",
    `    if (divisor > ${helper.divisorLimit}) {`,
    `        *output = ${intoBounds(helper, helper.operation === "div" ? "0U" : "numerator")};`,
    `        return false;  // Success`,
    `    }`,
  ];
};

/**
 * The #94 note above every overflow helper block: each helper's `b` is the
 * wider type (`OverflowHelperTemplates`), debug or not.
 */
const WIDER_PARAMETER_NOTE: readonly string[] = [
  "/* ADR-044 / Issue #94: the second parameter is the WIDER type, not the value type.",
  "   Narrowing it first would let an out-of-range operand truncate INTO range and defeat",
  `   the check: ${ReservedCnxName.overflowHelper("clamp", "add", "u8")}(0, 256) must saturate to 255, but (uint8_t)256 is 0, so a`,
  "   uint8_t parameter would return 0 -- the opposite of saturation. */",
];

/**
 * Generate all needed overflow helper functions
 * ADR-044: Overflow helper functions with clamping or panic behavior
 *
 * @param panic - 2.2's decision (`plan.panicOverflowHelpers`), not a re-read
 *   of debug mode: the block that decides it carries its hosted-libc cost
 */
const generateOverflowHelpers = (
  helpers: readonly IPlannedOverflowHelper[],
  panic: boolean,
): string[] => {
  if (helpers.length === 0) {
    return [];
  }

  const lines: string[] = [];

  if (panic) {
    lines.push(
      "// ADR-044: Debug overflow helper functions (panic on overflow)",
      "#include <limits.h>",
      "#include <stdio.h>",
      "#include <stdlib.h>",
      "",
      ...WIDER_PARAMETER_NOTE,
      "",
    );
  } else {
    lines.push(
      "// ADR-044: Overflow helper functions",
      "#include <limits.h>",
      "",
      ...WIDER_PARAMETER_NOTE,
      "",
    );
  }

  // Sort for deterministic output
  const sorted = [...helpers].sort((x, y) => x.name.localeCompare(y.name));
  for (const helper of sorted) {
    const definition = OverflowHelperTemplates.generate(helper, panic);
    if (definition) {
      lines.push(definition, "");
    }
  }

  return lines;
};

/**
 * Generate safe division helper functions for used integer types only
 * ADR-051: Safe division helpers that return error flag on division by zero
 */
const generateSafeDivHelpers = (
  helpers: readonly IPlannedSafeDivision[],
): string[] => {
  if (helpers.length === 0) {
    return [];
  }

  const lines: string[] = [];

  // Issue #1108: the <stdbool.h> dependency (helpers return a bool error flag)
  // is recorded as the `bool` type when the safe-div effect is applied, and the
  // plan decides the header from it (#1927). Emitting it here too would
  // duplicate the include.
  lines.push("// ADR-051: Safe division helper functions", "");

  const integerTypes = ["u8", "u16", "u32", "u64", "i8", "i16", "i32", "i64"];
  const ordered = [...helpers].sort(
    (a, b) =>
      integerTypes.indexOf(a.cnxType) - integerTypes.indexOf(b.cnxType) ||
      a.operation.localeCompare(b.operation) ||
      a.name.localeCompare(b.name),
  );

  for (const helper of ordered) {
    lines.push(...generateSafeArithmeticHelper(helper));
  }

  return lines;
};

/**
 * #1668: the single-evaluation saturating casts a file calls, one per
 * source/target pair (`"f32_u8"`). Each body is ADR-024's bounded ternary,
 * from the one shape `SaturatingCast` writes, over its parameter -- which is
 * the operand, evaluated once, at the call.
 */
const generateCastHelpers = (
  keys: readonly string[],
  cppMode: boolean,
): string[] => {
  if (keys.length === 0) return [];
  const cast = (type: string, expr: string): string =>
    CppModeHelper.cast(type, expr, { cppMode });
  const lines: string[] = [
    "/* ADR-024 / Issue #1668: a saturating float-to-integer cast whose operand has a side",
    "   effect -- a call, or a volatile or atomic read -- calls one of these, so the operand is",
    "   evaluated once. The inline bounded ternary reads its operand up to three times,",
    "   repeating the side effect. */",
    "",
  ];
  for (const key of keys) {
    const [sourceType, targetType] = key.split("_");
    const cType = TYPE_MAP[targetType];
    const body = SaturatingCast.expression(
      "value",
      sourceType,
      targetType,
      cType,
      cast,
    );
    if (cType === undefined || body === null) continue;
    lines.push(
      `static inline ${cType} ${ReservedCnxName.castHelper(sourceType, targetType)}(${SaturatingCast.floatCType(sourceType)} value) {`,
      `    return ${body};`,
      "}",
      "",
    );
  }
  return lines;
};

/**
 * ADR-034 (#2583): the one clamp into an enum, to its nearest member by the
 * enum's run table: every read of a bitmap field typed by an enum, which
 * changes nothing for a field the enum fills with no gap, and each such
 * field of a whole-bitmap write (`generateEnumFieldClampHelpers`). The loop
 * stops at the first run that ends at or above the value, so an enum with
 * no gap, one run, costs one pass. The conversion to the enum takes this call as its operand, never a
 * composite expression (MISRA C:2012 Rule 10.8).
 * The field's bits arrive as the parameter, so a `volatile` register member is
 * read once; a conditional over the read itself would read it twice. It works
 * in `uint32_t`, not the enum, so it needs no enum declared above it -- one
 * declared in the `.c` comes after the helpers -- and one serves every enum.
 */
const generateEnumClampHelper = (needed: boolean): string[] => {
  if (!needed) return [];
  return [
    "/* ADR-034 / Issue #2583: every value clamped into an enum passes through here: each read",
    "   of a bitmap field typed by an enum, and each such field of a value known only at run",
    "   time written to a whole bitmap. `runs` is the enum's run table: the first and last",
    "   value of each run of consecutive members, lowest first, `length` values in all. A value",
    "   below the lowest member becomes the lowest, one above the highest becomes the highest,",
    "   and one in a gap between two members becomes the closer of the two, the lower one on a",
    "   tie. Every value this returns is a member of the enum.",
    "   MISRA C:2012 Rule 10.5 deviation: the result is converted to the enum where a field's",
    "   value is read. A bit or bit range of the field is taken from the result itself,",
    "   unconverted, since an enum operand of a shift breaks MISRA C:2012 Rule 10.1. */",
    `static inline uint32_t ${ReservedCnxName.ENUM_CLAMP_HELPER}(uint32_t bits, const uint32_t runs[], uint32_t length) {`,
    "    uint32_t clamped = runs[length - 1U];",
    "    uint32_t below = runs[0U];",
    "    for (uint32_t i = 0U; i < length; i += 2U) {",
    "        const uint32_t first = runs[i];",
    "        const uint32_t last = runs[i + 1U];",
    "        if (bits <= last) {",
    "            if (bits >= first) {",
    "                clamped = bits;",
    "            } else if ((i == 0U) || ((first - bits) < (bits - below))) {",
    "                clamped = first;",
    "            } else {",
    "                clamped = below;",
    "            }",
    "            break;",
    "        }",
    "        below = last;",
    "    }",
    "    return clamped;",
    "}",
    "",
  ];
};

/**
 * ADR-034 (#2583): each clamped enum's run table, the first and last value
 * of each run of consecutive members, which the clamp helper reads
 */
const generateEnumRunTables = (
  tables: readonly (readonly [string, readonly number[]])[],
): string[] => {
  if (tables.length === 0) return [];
  return [
    ...tables.map(
      ([enumCName, values]) =>
        `static const uint32_t ${ReservedCnxName.enumRunsTable(enumCName)}[${values.length}U] = {${values.map((value) => `${value}U`).join(", ")}};`,
    ),
    "",
  ];
};

/**
 * ADR-034 (#2583): a value known only at run time written to a whole bitmap
 * is clamped field by field to each enum-typed field's nearest member, one
 * call per field, nested, so the value is evaluated once. One helper per
 * backing type (`"u8"`) takes and returns the bitmap's own type; the field
 * is clamped by the one clamp helper.
 */
const generateEnumFieldClampHelpers = (
  backingTypes: readonly string[],
  cppMode: boolean,
): string[] => {
  if (backingTypes.length === 0) return [];
  const lines: string[] = [
    "/* ADR-034 / Issue #2583: a value known only at run time written to a whole bitmap passes",
    "   through here once for each field typed by an enum it can hold a non-member of.",
    "   `mask` is the field's mask at bit 0, and `offset` its lowest bit. The field's bits are",
    "   clamped to the enum's nearest member by the clamp helper, and every other bit is kept.",
    "   MISRA C:2012 Rule 10.8: the value is widened before it is shifted, and only the",
    "   result, of the same essential type, is narrowed back to the backing type.",
    "   MISRA C:2012 Rule 10.3: a compound operator's result is converted to the backing",
    "   type by an explicit cast at the call site, so nothing is narrowed implicitly. */",
  ];
  for (const backing of backingTypes) {
    const cType = TYPE_MAP[backing];
    if (cType === undefined) continue;
    const cast = (type: string, expr: string): string =>
      CppModeHelper.cast(type, expr, { cppMode });
    lines.push(
      `static inline ${cType} ${ReservedCnxName.enumFieldClampHelper(backing)}(${cType} value, uint32_t mask, uint32_t offset, const uint32_t runs[], uint32_t length) {`,
      `    const uint32_t whole = ${cast("uint32_t", "value")};`,
      `    const uint32_t clamped = ${ReservedCnxName.ENUM_CLAMP_HELPER}((whole >> offset) & mask, runs, length);`,
      `    return ${cast(cType, "(whole & ~(mask << offset)) | (clamped << offset)")};`,
      "}",
    );
  }
  lines.push("");
  return lines;
};

// Export as an object for consistent module pattern
/**
 * ADR-058: the runtime integer lengths. Each is a loop over the value, not a
 * compiler builtin (`__builtin_clz`) or `snprintf`: C99 has no bit-width
 * operation (C23's `stdc_bit_width` is not on C99 targets), and counting
 * decimal digits by division needs no buffer, format or <stdio.h>. The
 * value is widened to 64 bits, so one helper serves every integer width.
 */
const generateLengthHelpers = (used: readonly string[]): string[] => {
  if (used.length === 0) return [];
  const needs = new Set(used);
  const lines: string[] = ["// ADR-058: runtime length helpers", ""];
  if (needs.has(ReservedCnxName.VALUE_BIT_LENGTH_HELPER)) {
    lines.push(
      "/* .value_bit_length: an unsigned value's bits up to its highest 1 */",
      `static inline uint32_t ${ReservedCnxName.VALUE_BIT_LENGTH_HELPER}(uint64_t value) {`,
      "    uint32_t bits = 0U;",
      "    uint64_t rest = value;",
      "    while (rest != 0U) {",
      "        bits++;",
      "        rest >>= 1U;",
      "    }",
      "    return bits;",
      "}",
      "",
    );
  }
  const signed = needs.has(ReservedCnxName.VALUE_CHAR_COUNT_SIGNED_HELPER);
  if (signed || needs.has(ReservedCnxName.VALUE_CHAR_COUNT_HELPER)) {
    lines.push(
      "/* .value_char_count: an integer's characters in decimal */",
      `static inline ${LengthProperty.CHAR_COUNT_C_TYPE} ${ReservedCnxName.VALUE_CHAR_COUNT_HELPER}(uint64_t value) {`,
      `    ${LengthProperty.CHAR_COUNT_C_TYPE} chars = 1U;`,
      "    uint64_t rest = value;",
      "    while (rest >= 10U) {",
      "        chars++;",
      "        rest /= 10U;",
      "    }",
      "    return chars;",
      "}",
      "",
    );
  }
  if (signed) {
    lines.push(
      "/* A negative value's '-' is a character too. Its magnitude is taken in",
      " * uint64_t, so negating INT64_MIN is defined (C99 6.2.5p9) */",
      `static inline ${LengthProperty.CHAR_COUNT_C_TYPE} ${ReservedCnxName.VALUE_CHAR_COUNT_SIGNED_HELPER}(int64_t value) {`,
      "    uint64_t magnitude = (value < 0) ? (0U - (uint64_t)value) : (uint64_t)value;",
      `    return ${ReservedCnxName.VALUE_CHAR_COUNT_HELPER}(magnitude) + ((value < 0) ? 1U : 0U);`,
      "}",
      "",
    );
  }
  return lines;
};

/**
 * #2207: the copy a string written from another string goes through. It moves
 * one character at a time, so a source that is the target copies each
 * character onto itself, where `strncpy` with overlapping arguments is
 * undefined. Then it zero-fills to the capacity as `strncpy` does, so the
 * bytes past the terminator are the same however the value was spelled. The
 * source is walked by pointer, not indexed by the target's count, so cppcheck
 * does not read `capacity` as a bound on a shorter literal (#2207 review).
 */
const generateStringCopyHelper = (needed: boolean): string[] =>
  needed
    ? [
        ComplianceAnnotations.render(ComplianceAnnotations.STRING_SELF_COPY),
        `static inline void ${ReservedCnxName.STRING_COPY_HELPER}(char* target, const char* source, uint32_t capacity) {`,
        "    const char* next = source;",
        "    uint32_t i = 0U;",
        "    while ((i < capacity) && (*next != '\\0')) {",
        "        target[i] = *next;",
        "        next++;",
        "        i++;",
        "    }",
        "    while (i < capacity) {",
        "        target[i] = '\\0';",
        "        i++;",
        "    }",
        "    target[capacity] = '\\0';",
        "}",
        "",
      ]
    : [];

const helperGenerators = {
  generateLengthHelpers,
  generateStringCopyHelper,
  generateOverflowHelpers,
  generateSafeDivHelpers,
  generateCastHelpers,
  generateEnumClampHelper,
  generateEnumRunTables,
  generateEnumFieldClampHelpers,
};

export default helperGenerators;
