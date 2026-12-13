import type IClampTypeInfo from "../../../../../types/IClampTypeInfo";
import type TOverflowBehavior from "../../../../../types/TOverflowBehavior";
import type IPlannedBoundedOperation from "../../../../../types/IPlannedBoundedOperation";
import type TBoundedOperation from "../../../../../types/TBoundedOperation";

const OPERATOR_SYMBOL: Readonly<Record<TBoundedOperation, string>> = {
  add: "+",
  sub: "-",
  mul: "*",
  div: "/",
  mod: "%",
};

/**
 * ADR-044 (#2602): the helpers that narrow a value into `clamp(low, high)`
 * or `wrap(low, high)`, one per type, and the helpers of an operation over
 * `wrap(low, high)` operands, one per operator and type. A store narrows at
 * its place's type; a `wrap` operation computes its exact value in a wider
 * type, or at 64 bits reduces it by residues, and narrows that.
 *
 * A `wrap` works in the unsigned type of its width, where C defines every
 * subtraction, so it needs no wider type: the span of bounds that are not
 * the type's own limits (E0954) fits it, and so does the distance between
 * any two values. The result `low + offset` lies in `low..high`, so it is
 * formed without a conversion C leaves to the implementation.
 */
/** The operations whose divisor is the wider type (#94) */
const DIVIDES: ReadonlySet<TBoundedOperation> = new Set(["div", "mod"]);

/**
 * #94, #2415: a divisor past the type reaches the helper whole, so `a / 300`
 * on a `u8` is 0 rather than `a / 44`
 */
const DIVISOR_NOTE =
  " b is the WIDER type (Issue #94): a divisor past the type reaches it whole, not truncated into it.";

class BoundsHelperTemplates {
  static of(
    info: IClampTypeInfo,
    name: string,
    behavior: TOverflowBehavior,
  ): string {
    return behavior === "clamp"
      ? BoundsHelperTemplates.clamp(info, name)
      : BoundsHelperTemplates.wrap(info, name);
  }

  private static signature(info: IClampTypeInfo, name: string): string {
    const t = info.cType;
    return `static inline ${t} ${name}(${t} value, ${t} low, ${t} high)`;
  }

  /** The bound nearest to a value outside the bounds */
  private static clamp(info: IClampTypeInfo, name: string): string {
    return `/* ADR-044 / Issue #2602: a value outside clamp(low, high) becomes the bound nearest to it. */
${BoundsHelperTemplates.signature(info, name)} {
    ${info.cType} result = value;
    if (result < low) {
        result = low;
    }
    if (result > high) {
        result = high;
    }
    return result;
}`;
  }

  /** `low + ((value - low) mod span)`, the modulo never negative */
  private static wrap(info: IClampTypeInfo, name: string): string {
    return `/* ADR-044 / Issue #2602: a value outside wrap(low, high) wraps by the span, low + ((value - low) mod span), computed in ${BoundsHelperTemplates.unsignedOf(info)}, where C defines every subtraction. */
${BoundsHelperTemplates.signature(info, name)} {
${BoundsHelperTemplates.wrapped(info, "value", "low", "high")}
    return result;
}`;
  }

  /**
   * The statements that leave `result`, of `info`'s type, holding `value`
   * wrapped into `low..high`, all three of that type. They work in the
   * unsigned type of its width, where C defines every subtraction.
   */
  private static wrapped(
    info: IClampTypeInfo,
    value: string,
    low: string,
    high: string,
  ): string {
    const u = BoundsHelperTemplates.unsignedOf(info);
    const own = (operand: string): string =>
      info.isUnsigned ? operand : `(${u})${operand}`;
    return `    const ${u} span = (${u})((${u})(${own(high)} - ${own(low)}) + 1U);
    ${u} offset;
    if (${value} >= ${low}) {
        offset = (${u})((${u})(${own(value)} - ${own(low)}) % span);
    } else {
        const ${u} below = (${u})((${u})(${own(low)} - ${own(value)}) % span);
        offset = (below == 0U) ? 0U : (${u})(span - below);
    }
${BoundsHelperTemplates.result(info, u, low)}`;
  }

  private static unsignedOf(info: IClampTypeInfo): string {
    return info.isUnsigned ? info.cType : `u${info.cType}`;
  }

  /**
   * An operation over `wrap(low, high)` operands: its exact value wrapped
   * into the bounds. Up to 32 bits the exact value is computed in a wider
   * type that holds it and wrapped there; the result lies in `low..high`, so
   * converting it back is exact.
   */
  static ofOperation(
    info: IClampTypeInfo,
    name: string,
    reduces: IPlannedBoundedOperation,
  ): string {
    const wide = reduces.wide;
    if (wide === null) {
      return BoundsHelperTemplates.ofResidues(info, name, reduces.operation);
    }
    const t = info.cType;
    const w = wide.cType;
    const symbol = OPERATOR_SYMBOL[reduces.operation];
    const divides = DIVIDES.has(reduces.operation);
    const b = divides ? info.widerType : t;
    return `/* ADR-044 / Issue #2602: a ${symbol} b wrapped into wrap(low, high), the exact value computed in ${w}, which holds it, then wrapped by the span.${divides ? DIVISOR_NOTE : ""} */
static inline ${t} ${name}(${t} a, ${b} b, ${t} low, ${t} high) {
${BoundsHelperTemplates.exactValue(info, wide, symbol, divides)}
    const ${w} wideLow = (${w})low;
    const ${w} wideHigh = (${w})high;
${BoundsHelperTemplates.wrapped(wide, "value", "wideLow", "wideHigh")}
    return (${t})result;
}`;
  }

  /**
   * The statements that leave `value`, of `wide`'s type, holding the exact
   * `a op b`. A divisor is the wider type (#94), which `wide` holds when it
   * is signed. An unsigned quotient or remainder is computed in the
   * divisor's type, where it is exact and no larger than `a`, and converted
   * from a variable, not from the composite (MISRA C:2012 Rule 10.8).
   */
  private static exactValue(
    info: IClampTypeInfo,
    wide: IClampTypeInfo,
    symbol: string,
    divides: boolean,
  ): string {
    const w = wide.cType;
    if (!divides) return `    const ${w} value = (${w})a ${symbol} (${w})b;`;
    if (info.widerType === w)
      return `    const ${w} value = (${w})a ${symbol} b;`;
    const b = info.widerType;
    return `    const ${b} exact = (${b})a ${symbol} b;
    const ${w} value = (${w})exact;`;
  }

  /**
   * A 64-bit `a op b` wrapped into `wrap(low, high)`. No standard C type
   * is wider, so the exact value is reduced modulo the span before `low` is
   * subtracted: each operand's residue, then the operation on residues,
   * which stays below the span in `uint64_t`. Only a `MIN / -1` quotient,
   * 2^63, leaves an `int64_t`, and its residue is taken directly.
   */
  private static ofResidues(
    info: IClampTypeInfo,
    name: string,
    operation: TBoundedOperation,
  ): string {
    const t = info.cType;
    const u = "uint64_t";
    const own = (operand: string): string =>
      info.isUnsigned ? operand : `(${u})${operand}`;
    return `/* ADR-044 / Issue #2602: a 64-bit a ${OPERATOR_SYMBOL[operation]} b wrapped into wrap(low, high), the exact value reduced modulo the span in ${u}, since no wider standard type holds it. */
static inline ${t} ${name}(${t} a, ${t} b, ${t} low, ${t} high) {
    const ${u} span = (${u})((${u})(${own("high")} - ${own("low")}) + 1U);
${BoundsHelperTemplates.residue(info, "lowResidue", "low")}
${BoundsHelperTemplates.valueResidue(info, operation)}
    const ${u} offset = ${BoundsHelperTemplates.subtractMod("valueResidue", "lowResidue")};
${BoundsHelperTemplates.result(info, u, "low")}
    return result;
}`;
  }

  /** The residue of the exact value, modulo the span */
  private static valueResidue(
    info: IClampTypeInfo,
    operation: TBoundedOperation,
  ): string {
    const operands = `${BoundsHelperTemplates.residue(info, "aResidue", "a")}
${BoundsHelperTemplates.residue(info, "bResidue", "b")}`;
    switch (operation) {
      case "add":
        return `${operands}
    const uint64_t valueResidue = ${BoundsHelperTemplates.addMod("aResidue", "bResidue")};`;
      case "sub":
        return `${operands}
    const uint64_t valueResidue = ${BoundsHelperTemplates.subtractMod("aResidue", "bResidue")};`;
      case "mul":
        return `${operands}
    uint64_t valueResidue = 0U;
    uint64_t addend = aResidue;
    uint64_t multiplier = bResidue;
    while (multiplier != 0U) {
        if ((multiplier & 1U) != 0U) {
            valueResidue = ${BoundsHelperTemplates.addMod("valueResidue", "addend")};
        }
        addend = ${BoundsHelperTemplates.addMod("addend", "addend")};
        multiplier = multiplier >> 1U;
    }`;
      case "div":
      case "mod":
        return BoundsHelperTemplates.divisionResidue(info, operation);
    }
  }

  /**
   * A quotient or a remainder is exact in the type, but for a signed
   * `MIN / -1`, whose quotient is 2^63, and `MIN % -1`, which C leaves
   * undefined and whose remainder is 0
   */
  private static divisionResidue(
    info: IClampTypeInfo,
    operation: "div" | "mod",
  ): string {
    const t = info.cType;
    const symbol = operation === "div" ? "/" : "%";
    if (info.isUnsigned) {
      return `    const uint64_t valueResidue = (uint64_t)(a ${symbol} b) % span;`;
    }
    const atMin = operation === "div" ? "((uint64_t)1U << 63U) % span" : "0U";
    return `    uint64_t valueResidue;
    if ((b == -1) && (a == ${info.minValue})) {
        valueResidue = ${atMin};
    } else {
        const ${t} exact = a ${symbol} b;
${BoundsHelperTemplates.residue(info, "exactResidue", "exact", "        ")}
        valueResidue = exactResidue;
    }`;
  }

  /**
   * `operand` modulo the span, never negative. A negative one's magnitude
   * is formed as `-(operand + 1) + 1`, which holds MIN's too.
   */
  private static residue(
    info: IClampTypeInfo,
    target: string,
    operand: string,
    indent = "    ",
  ): string {
    if (info.isUnsigned) {
      return `${indent}const uint64_t ${target} = ${operand} % span;`;
    }
    return `${indent}uint64_t ${target};
${indent}if (${operand} >= 0) {
${indent}    ${target} = (uint64_t)${operand} % span;
${indent}} else {
${indent}    const uint64_t ${target}Below = ((uint64_t)(-(${operand} + 1)) + 1U) % span;
${indent}    ${target} = (${target}Below == 0U) ? 0U : (uint64_t)(span - ${target}Below);
${indent}}`;
  }

  /** `(x + y) mod span` for residues below the span, never past it */
  private static addMod(x: string, y: string): string {
    return `(${x} >= (uint64_t)(span - ${y})) ? (uint64_t)(${x} - (uint64_t)(span - ${y})) : (uint64_t)(${x} + ${y})`;
  }

  /** `(x - y) mod span` for residues below the span, never negative */
  private static subtractMod(x: string, y: string): string {
    return `(${x} >= ${y}) ? (uint64_t)(${x} - ${y}) : (uint64_t)(span - (uint64_t)(${y} - ${x}))`;
  }

  /**
   * `low + offset`, which lies in `low..high`. A signed offset past the
   * type's maximum is added in two steps, since converting it would be the
   * implementation's choice; low is negative there, so neither step
   * overflows.
   */
  private static result(info: IClampTypeInfo, u: string, low: string): string {
    const t = info.cType;
    if (info.isUnsigned)
      return `    const ${t} result = (${t})(${low} + offset);`;
    const max = info.maxValue;
    return `    ${t} result;
    if (offset <= (${u})${max}) {
        result = (${t})(${low} + (${t})offset);
    } else {
        result = (${t})((${t})(${low} + ${max}) + (${t})(offset - (${u})${max}));
    }`;
  }
}

export default BoundsHelperTemplates;
