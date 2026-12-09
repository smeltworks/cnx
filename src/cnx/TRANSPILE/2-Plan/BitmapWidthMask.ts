import C_TYPE_WIDTH from "./types/C_TYPE_WIDTH";

/**
 * Whole-bitmap arithmetic runs at the bitmap's width, carry included, and a
 * carry out of the top bit is dropped (ADR-034). A bitmap whose width fills
 * its backing type drops it in the conversion to that type. A narrower one,
 * a `bitmap24` in a `uint32_t`, keeps it in the bits above its width unless
 * the value is masked, which this decides and writes.
 */
class BitmapWidthMask {
  /**
   * The `U` mask that reduces a value of the backing type `cType` to
   * `bitWidth` bits, or null when the width fills the backing type
   */
  static of(bitWidth: number, cType: string): string | null {
    const backing = C_TYPE_WIDTH[cType];
    if (backing === undefined || bitWidth >= backing) return null;
    const mask = (1n << BigInt(bitWidth)) - 1n;
    return `0x${mask.toString(16).toUpperCase()}U`;
  }

  /**
   * `value`, an expression of the backing type that binds at least as
   * tightly as a cast (a call, a name, a cast), reduced by `mask`
   */
  static apply(mask: string | null, value: string): string {
    return mask === null ? value : `${value} & ${mask}`;
  }
}

export default BitmapWidthMask;
