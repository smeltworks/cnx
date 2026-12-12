import type IClampTypeInfo from "../../../../../types/IClampTypeInfo";
import type TOverflowBehavior from "../../../../../types/TOverflowBehavior";

/**
 * ADR-044 (#2602): the helpers that narrow a value into `clamp(low, high)`
 * or `wrap(low, high)`, one per type. A store narrows at its place's type;
 * a reducing operation narrows its exact value at the wide type it was
 * computed in, then converts the in-bounds result back.
 *
 * A `wrap` works in the unsigned type of its width, where C defines every
 * subtraction, so it needs no wider type: the span of bounds that are not
 * the type's own limits (E0954) fits it, and so does the distance between
 * any two values. The result `low + offset` lies in `low..high`, so it is
 * formed without a conversion C leaves to the implementation.
 */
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
    const t = info.cType;
    const u = info.isUnsigned ? t : `u${t}`;
    const own = (operand: string): string =>
      info.isUnsigned ? operand : `(${u})${operand}`;
    return `/* ADR-044 / Issue #2602: a value outside wrap(low, high) wraps by the span, low + ((value - low) mod span), computed in ${u}, where C defines every subtraction. */
${BoundsHelperTemplates.signature(info, name)} {
    const ${u} span = (${u})((${u})(${own("high")} - ${own("low")}) + 1U);
    ${u} offset;
    if (value >= low) {
        offset = (${u})((${u})(${own("value")} - ${own("low")}) % span);
    } else {
        const ${u} below = (${u})((${u})(${own("low")} - ${own("value")}) % span);
        offset = (below == 0U) ? 0U : (${u})(span - below);
    }
${BoundsHelperTemplates.result(info, u)}
}`;
  }

  /**
   * `low + offset`, which lies in `low..high`. A signed offset past the
   * type's maximum is added in two steps, since converting it would be the
   * implementation's choice; low is negative there, so neither step
   * overflows.
   */
  private static result(info: IClampTypeInfo, u: string): string {
    const t = info.cType;
    if (info.isUnsigned) return `    return (${t})(low + offset);`;
    const max = info.maxValue;
    return `    ${t} result;
    if (offset <= (${u})${max}) {
        result = (${t})(low + (${t})offset);
    } else {
        result = (${t})((${t})(low + ${max}) + (${t})(offset - (${u})${max}));
    }
    return result;`;
  }
}

export default BoundsHelperTemplates;
