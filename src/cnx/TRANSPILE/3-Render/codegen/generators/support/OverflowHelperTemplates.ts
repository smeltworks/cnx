/**
 * Overflow Helper Templates
 *
 * Template-based generation for overflow-safe arithmetic helpers.
 * Reduces duplication between clamp (release) and panic (debug) modes
 * by extracting common type resolution and function structure.
 *
 * Issue #707: Extracted from HelperGenerator.ts to reduce code duplication.
 */

import BoundsHelperTemplates from "./BoundsHelperTemplates";
import type IClampTypeInfo from "../../../../../types/IClampTypeInfo";
import type IPlannedOverflowHelper from "../../../../../types/IPlannedOverflowHelper";
import type TOverflowBehavior from "../../../../../types/TOverflowBehavior";

// C newline escape for generated fprintf statements (S7780: use raw string)
const C_NEWLINE = String.raw`\n`;

/**
 * Every helper's signature. `b` is the wider type for every one (#94), the
 * one fact 2.2 decides through `ClampTypes`, for an atomic's `__operand`
 * (`AtomicOperandType`) too, and stores on the planned helper.
 */
function generateSignature(info: IClampTypeInfo, name: string): string {
  return `static inline ${info.cType} ${name}(${info.cType} a, ${info.widerType} b)`;
}

/**
 * Generate panic block for debug mode
 */
function generatePanicBlock(cnxType: string, opName: string): string {
  return `        fprintf(stderr, "PANIC: Integer overflow in ${cnxType} ${opName}${C_NEWLINE}");
        abort();`;
}

// Operation names for panic messages
const OPERATION_NAMES: Record<string, string> = {
  add: "addition",
  sub: "subtraction",
  mul: "multiplication",
  div: "division",
  neg: "negation",
};

/**
 * What a signed helper does at its one overflow at MIN (`MIN / -1`, `-MIN`):
 * `wrap` gives MIN, `clamp` gives MAX, and `--debug` panics.
 */
function generateMinimumOverflow(
  info: IClampTypeInfo,
  behavior: TOverflowBehavior,
  debugMode: boolean,
  opName: string,
): string {
  if (behavior === "wrap") return `return ${info.minValue};`;
  if (!debugMode) return `return ${info.maxValue};`;
  return `{
${generatePanicBlock(info.cnxType, opName)}
    }`;
}

const MIN_BY_MINUS_ONE_COMMENT =
  "    /* ADR-044 / Issue #1790: C leaves MIN / -1 and MIN % -1 undefined, and x86 traps on them. */";

/**
 * Templates for unsigned clamp operations.
 *
 * Issue #94: the wide-operand check runs in the wider type, so it also
 * prevents the narrowing cast below from truncating.
 *
 * Issue #1143: these previously called __builtin_add_overflow /
 * __builtin_sub_overflow / __builtin_mul_overflow after the wide-operand
 * check. That call was unreachable -- the check is already a complete
 * overflow test, so the builtin's condition could never be true (verified
 * over 58,903,538 cases: u8 exhaustive, u16 exhaustive, u32/u64
 * boundary-biased; the branch fired zero times). It was introduced by #238
 * as a value-range hint for -Wstringop-overflow, but it does not suppress
 * that diagnostic either: with and without it, GCC emits identical
 * -Wstringop-overflow and -Warray-bounds output. Removing it drops a
 * GCC 5+ / Clang 3.8+ requirement from generated code, which is otherwise
 * C99, and shrinks these helpers by ~30% at -Os on Cortex-M4.
 */
class UnsignedClampTemplates {
  static add(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.add;

    if (debugMode) {
      return `${sig} {
    if (b > (${info.widerType})(${info.maxValue} - a)) {
${generatePanicBlock(info.cnxType, opName)}
    }
    return (${info.cType})(a + (${info.cType})b);
}`;
    }

    return `${sig} {
    if (b > (${info.widerType})(${info.maxValue} - a)) return ${info.maxValue};
    return (${info.cType})(a + (${info.cType})b);
}`;
  }

  static sub(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.sub;
    // Use "underflow" message for unsigned subtraction
    const panicMsg = `Integer underflow in ${info.cnxType} ${opName}`;

    if (debugMode) {
      return `${sig} {
    if (b > (${info.widerType})a) {
        fprintf(stderr, "PANIC: ${panicMsg}${C_NEWLINE}");
        abort();
    }
    return (${info.cType})(a - (${info.cType})b);
}`;
    }

    // Use > (not >=) since b == a is in range and yields 0 from the subtraction
    return `${sig} {
    if (b > (${info.widerType})a) return 0;
    return (${info.cType})(a - (${info.cType})b);
}`;
  }

  static mul(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.mul;

    if (debugMode) {
      return `${sig} {
    if (b != 0 && a > ${info.maxValue} / b) {
${generatePanicBlock(info.cnxType, opName)}
    }
    return (${info.cType})(a * (${info.cType})b);
}`;
    }

    return `${sig} {
    if (b != 0 && a > ${info.maxValue} / b) return ${info.maxValue};
    return (${info.cType})(a * (${info.cType})b);
}`;
  }
}

/**
 * Templates for signed narrow types using wider arithmetic
 * Issue #94: Compute in wider type, then clamp to avoid UB
 */
class SignedWiderTemplates {
  static add(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.add;

    if (debugMode) {
      return `${sig} {
    ${info.widerType} result = (${info.widerType})a + b;
    if (result > ${info.maxValue} || result < ${info.minValue}) {
${generatePanicBlock(info.cnxType, opName)}
    }
    return (${info.cType})result;
}`;
    }

    return `${sig} {
    ${info.widerType} result = (${info.widerType})a + b;
    if (result > ${info.maxValue}) return ${info.maxValue};
    if (result < ${info.minValue}) return ${info.minValue};
    return (${info.cType})result;
}`;
  }

  static sub(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.sub;

    if (debugMode) {
      return `${sig} {
    ${info.widerType} result = (${info.widerType})a - b;
    if (result > ${info.maxValue} || result < ${info.minValue}) {
${generatePanicBlock(info.cnxType, opName)}
    }
    return (${info.cType})result;
}`;
    }

    return `${sig} {
    ${info.widerType} result = (${info.widerType})a - b;
    if (result > ${info.maxValue}) return ${info.maxValue};
    if (result < ${info.minValue}) return ${info.minValue};
    return (${info.cType})result;
}`;
  }

  static mul(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.mul;

    if (debugMode) {
      return `${sig} {
    ${info.widerType} result = (${info.widerType})a * b;
    if (result > ${info.maxValue} || result < ${info.minValue}) {
${generatePanicBlock(info.cnxType, opName)}
    }
    return (${info.cType})result;
}`;
    }

    return `${sig} {
    ${info.widerType} result = (${info.widerType})a * b;
    if (result > ${info.maxValue}) return ${info.maxValue};
    if (result < ${info.minValue}) return ${info.minValue};
    return (${info.cType})result;
}`;
  }
}

/**
 * Templates for i64 (widest type) using manual overflow checks
 */
class SignedWidestTemplates {
  static add(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.add;

    if (debugMode) {
      return `${sig} {
    if ((b > 0 && a > ${info.maxValue} - b) || (b < 0 && a < ${info.minValue} - b)) {
${generatePanicBlock(info.cnxType, opName)}
    }
    return a + b;
}`;
    }

    return `${sig} {
    if (b > 0 && a > ${info.maxValue} - b) return ${info.maxValue};
    if (b < 0 && a < ${info.minValue} - b) return ${info.minValue};
    return a + b;
}`;
  }

  static sub(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.sub;

    if (debugMode) {
      return `${sig} {
    if ((b < 0 && a > ${info.maxValue} + b) || (b > 0 && a < ${info.minValue} + b)) {
${generatePanicBlock(info.cnxType, opName)}
    }
    return a - b;
}`;
    }

    return `${sig} {
    if (b < 0 && a > ${info.maxValue} + b) return ${info.maxValue};
    if (b > 0 && a < ${info.minValue} + b) return ${info.minValue};
    return a - b;
}`;
  }

  static mul(info: IClampTypeInfo, name: string, debugMode: boolean): string {
    const sig = generateSignature(info, name);
    const opName = OPERATION_NAMES.mul;

    if (debugMode) {
      return `${sig} {
    if (a != 0 && b != 0) {
        if ((a > 0 && b > 0 && a > ${info.maxValue} / b) ||
            (a < 0 && b < 0 && a < ${info.maxValue} / b) ||
            (a > 0 && b < 0 && b < ${info.minValue} / a) ||
            (a < 0 && b > 0 && a < ${info.minValue} / b)) {
${generatePanicBlock(info.cnxType, opName)}
        }
    }
    return a * b;
}`;
    }

    return `${sig} {
    if (a == 0 || b == 0) return 0;
    if (a > 0 && b > 0 && a > ${info.maxValue} / b) return ${info.maxValue};
    if (a < 0 && b < 0 && a < ${info.maxValue} / b) return ${info.maxValue};
    if (a > 0 && b < 0 && b < ${info.minValue} / a) return ${info.minValue};
    if (a < 0 && b > 0 && a < ${info.minValue} / b) return ${info.minValue};
    return a * b;
}`;
  }
}

/**
 * ADR-044 (#1790): a signed `/` and `%`, the one case of each that overflows
 * being `MIN / -1`. `clamp` gives MAX, `wrap` gives MIN, and the remainder is
 * 0 under either. Every type tests the case in its own width, so an i32
 * divides in 32 bits rather than through a 64-bit library division on the
 * embedded targets (#1790 review). `b` is the wider type, as for every
 * helper (#94): a header macro is not narrowed at the call, so a divisor past
 * the type is answered exactly by comparison, never by a wider division.
 */
class SignedDivisionTemplates {
  static div(
    info: IClampTypeInfo,
    name: string,
    behavior: TOverflowBehavior,
    debugMode: boolean,
  ): string {
    const onOverflow = generateMinimumOverflow(
      info,
      behavior,
      debugMode,
      OPERATION_NAMES.div,
    );
    const sig = generateSignature(info, name);
    return `${sig} {
${MIN_BY_MINUS_ONE_COMMENT}
    if (b == -1 && a == ${info.minValue}) ${onOverflow}
${SignedDivisionTemplates.pastType(info, "-1", "0")}    return (${info.cType})(a / (${info.cType})b);
}`;
  }

  static mod(info: IClampTypeInfo, name: string): string {
    const sig = generateSignature(info, name);
    return `${sig} {
${MIN_BY_MINUS_ONE_COMMENT}
    if (b == -1) return 0;
${SignedDivisionTemplates.pastType(info, "0", "a")}    return (${info.cType})(a % (${info.cType})b);
}`;
  }

  /**
   * A divisor past the type is at least as large as `a`, so the quotient is
   * 0 and the remainder `a`, but for `MIN` by `MAX + 1`: -1 and 0. Nothing
   * for an i64, whose wider type is its own.
   */
  private static pastType(
    info: IClampTypeInfo,
    atMinByMaxPlusOne: string,
    otherwise: string,
  ): string {
    if (info.widerType === info.cType) return "";
    return `    if (b < ${info.minValue} || b > ${info.maxValue}) {
        return (a == ${info.minValue} && b == (${info.widerType})${info.maxValue} + 1) ? ${atMinByMaxPlusOne} : ${otherwise};
    }
`;
  }
}

/**
 * #2418: a signed unary `-`, an operator of its own, whose one overflow is
 * `-MIN`. Its one parameter is the value type: the operand is a value of it.
 */
class SignedNegationTemplates {
  static neg(
    info: IClampTypeInfo,
    name: string,
    behavior: TOverflowBehavior,
    debugMode: boolean,
  ): string {
    const onOverflow = generateMinimumOverflow(
      info,
      behavior,
      debugMode,
      OPERATION_NAMES.neg,
    );
    return `static inline ${info.cType} ${name}(${info.cType} a) {
    /* ADR-044 / Issue #2418: -MIN is past the type. C leaves it undefined for an int, and narrows it back to MIN for a narrower type. */
    if (a == ${info.minValue}) ${onOverflow}
    return (${info.cType})(-a);
}`;
  }
}

/**
 * The definition of one overflow helper 2.2 planned, under the name it
 * decided (#1790 review): nothing here works a name out again.
 *
 * @param panic - 2.2's panic decision; a `clamp` helper then aborts on overflow
 * @returns The helper's definition, or null for an operation with no template
 */
function generateHelper(
  helper: IPlannedOverflowHelper,
  panic: boolean,
): string | null {
  const { name, behavior, operation } = helper;
  const debugMode = panic && behavior === "clamp";
  const info = helper.types;

  if (operation === "bounds") {
    return BoundsHelperTemplates.of(info, name, behavior);
  }
  if (helper.reduces !== undefined) {
    return BoundsHelperTemplates.ofOperation(info, name, helper.reduces);
  }
  if (!info.isUnsigned && operation === "div") {
    return SignedDivisionTemplates.div(info, name, behavior, debugMode);
  }
  if (!info.isUnsigned && operation === "mod") {
    return SignedDivisionTemplates.mod(info, name);
  }
  if (!info.isUnsigned && operation === "neg") {
    return SignedNegationTemplates.neg(info, name, behavior, debugMode);
  }
  if (behavior === "wrap") {
    return null;
  }

  // Select template based on type characteristics
  if (info.isUnsigned) {
    switch (operation) {
      case "add":
        return UnsignedClampTemplates.add(info, name, debugMode);
      case "sub":
        return UnsignedClampTemplates.sub(info, name, debugMode);
      case "mul":
        return UnsignedClampTemplates.mul(info, name, debugMode);
      default:
        return null;
    }
  } else if (info.useWiderArithmetic) {
    switch (operation) {
      case "add":
        return SignedWiderTemplates.add(info, name, debugMode);
      case "sub":
        return SignedWiderTemplates.sub(info, name, debugMode);
      case "mul":
        return SignedWiderTemplates.mul(info, name, debugMode);
      default:
        return null;
    }
  } else {
    // i64: widest signed type
    switch (operation) {
      case "add":
        return SignedWidestTemplates.add(info, name, debugMode);
      case "sub":
        return SignedWidestTemplates.sub(info, name, debugMode);
      case "mul":
        return SignedWidestTemplates.mul(info, name, debugMode);
      default:
        return null;
    }
  }
}

/**
 * Overflow Helper Templates API
 */
class OverflowHelperTemplates {
  /**
   * ADR-044: a planned helper's definition. A `wrap` helper (#1790) has no
   * panic body: under `--debug` 2.2 plans a `wrap` operation as a `clamp` one,
   * whose helper panics (#2408).
   */
  static generate(
    helper: IPlannedOverflowHelper,
    panic: boolean,
  ): string | null {
    return generateHelper(helper, panic);
  }
}

export default OverflowHelperTemplates;
