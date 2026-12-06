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
import StringUtils from "../../../../../utils/StringUtils";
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
  const quotient =
    helper.inner !== null
      ? `${helper.inner}(numerator, divisor)`
      : helper.divisorLimit === null
        ? `numerator ${opSymbol} divisor`
        : `numerator ${opSymbol} (${cType})divisor`;
  return [
    `static inline ${SafeDivisionTypes.RESULT_C_TYPE} ${helper.name}(${cType}* output, ${cType} numerator, ${divisorType} divisor, ${cType} defaultValue) {`,
    `    if (divisor == 0) {`,
    `        *output = defaultValue;`,
    `        return true;  // Error occurred`,
    `    }`,
    ...unsignedPastType(helper),
    `    *output = ${quotient};`,
    `    return false;  // Success`,
    `}`,
    "",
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
    `        *output = ${helper.operation === "div" ? "0U" : "numerator"};`,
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
  "   the check: cnx_clamp_add_u8(0, 256) must saturate to 255, but (uint8_t)256 is 0, so a",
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
 * ADR-034 (#2583): every read of a bitmap field typed by an enum, clamped to
 * the enum's highest value, which changes nothing for a field the enum fills.
 * The conversion to the enum takes this call as its operand, never a
 * composite expression (MISRA C:2012 Rule 10.8).
 * The field's bits arrive as the parameter, so a `volatile` register member is
 * read once; a conditional over the read itself would read it twice. It works
 * in `uint32_t`, not the enum, so it needs no enum declared above it -- one
 * declared in the `.c` comes after the helpers -- and one serves every enum.
 */
const generateEnumClampHelper = (needed: boolean): string[] => {
  if (!needed) return [];
  return [
    "/* ADR-034 / Issue #2583: each read of a bitmap field typed by an enum passes the field's",
    "   bits through here, read once, as the parameter. A field holding a value below the",
    "   enum's lowest value reads back as `lowest`, one above its highest as `highest`.",
    "   MISRA C:2012 Rule 10.5 deviation: the result is converted to the enum where the",
    "   field's value is read. The enum has a member for every value from `lowest` to",
    "   `highest` (E0952), so every value this returns is a member of the enum.",
    "   A bit or bit range of the field is taken from the result itself, unconverted, since",
    "   an enum operand of a shift breaks MISRA C:2012 Rule 10.1. */",
    `static inline uint32_t ${ReservedCnxName.ENUM_CLAMP_HELPER}(uint32_t bits, uint32_t lowest, uint32_t highest) {`,
    "    uint32_t clamped = bits;",
    "    if (bits < lowest) {",
    "        clamped = lowest;",
    "    } else if (bits > highest) {",
    "        clamped = highest;",
    "    } else {",
    "        /* the field holds a member */",
    "    }",
    "    return clamped;",
    "}",
    "",
  ];
};

/**
 * ADR-034 (#2583): a value known only at run time written to a whole bitmap
 * is clamped into each enum-typed field's enum (owner ruling on #2619), one
 * call per field, nested, so the value is evaluated once. One helper per
 * backing type (`"u8"`) keeps every operand of that type, so no composite
 * value is widened (MISRA C:2012 Rules 10.6 and 10.8) and the result needs no
 * conversion back.
 */
const generateEnumFieldClampHelpers = (
  backingTypes: readonly string[],
  cppMode: boolean,
): string[] => {
  if (backingTypes.length === 0) return [];
  const lines: string[] = [
    "/* ADR-034 / Issue #2583: a value known only at run time written to a whole bitmap passes",
    "   through here once for each field typed by an enum it can hold a non-member of.",
    "   `mask`, `lowest` and `highest` are the field's mask and its enum's lowest and highest",
    "   values, each in place. A field below `lowest` is set to `lowest`, one above `highest`",
    "   to `highest`, and every other bit is kept. The enum has a member for every value from",
    "   `lowest` to `highest`, so the field then holds a member of the enum.",
    "   MISRA C:2012 Rules 10.6 and 10.8: every operand and the result are of the bitmap's",
    "   backing type, so no composite expression is assigned or cast to a wider type.",
    "   MISRA C:2012 Rule 10.3: a compound operator's result is converted to the backing",
    "   type by an explicit cast at the call site, so nothing is narrowed implicitly. */",
  ];
  for (const backing of backingTypes) {
    const cType = TYPE_MAP[backing];
    if (cType === undefined) continue;
    const cast = (expr: string): string =>
      CppModeHelper.cast(cType, expr, { cppMode });
    lines.push(
      `static inline ${cType} ${ReservedCnxName.enumFieldClampHelper(backing)}(${cType} value, ${cType} mask, ${cType} lowest, ${cType} highest) {`,
      `    const ${cType} bits = value & mask;`,
      `    const ${cType} kept = value & ${cast("~mask")};`,
      `    ${cType} clamped = value;`,
      "    if (bits < lowest) {",
      `        clamped = ${cast("kept | lowest")};`,
      "    } else if (bits > highest) {",
      `        clamped = ${cast("kept | highest")};`,
      "    } else {",
      "        /* the field holds a member */",
      "    }",
      "    return clamped;",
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
  if (needs.has(LengthProperty.VALUE_BIT_LENGTH)) {
    lines.push(
      "/* .value_bit_length: an unsigned value's bits up to its highest 1 */",
      `static inline uint32_t ${LengthProperty.VALUE_BIT_LENGTH}(uint64_t value) {`,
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
  const signed = needs.has(LengthProperty.VALUE_CHAR_COUNT_SIGNED);
  if (signed || needs.has(LengthProperty.VALUE_CHAR_COUNT)) {
    lines.push(
      "/* .value_char_count: an integer's characters in decimal */",
      `static inline ${LengthProperty.CHAR_COUNT_C_TYPE} ${LengthProperty.VALUE_CHAR_COUNT}(uint64_t value) {`,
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
      `static inline ${LengthProperty.CHAR_COUNT_C_TYPE} ${LengthProperty.VALUE_CHAR_COUNT_SIGNED}(int64_t value) {`,
      "    uint64_t magnitude = (value < 0) ? (0U - (uint64_t)value) : (uint64_t)value;",
      `    return ${LengthProperty.VALUE_CHAR_COUNT}(magnitude) + ((value < 0) ? 1U : 0U);`,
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
        `static inline void ${StringUtils.COPY_HELPER}(char* target, const char* source, uint32_t capacity) {`,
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
  generateEnumFieldClampHelpers,
};

export default helperGenerators;
