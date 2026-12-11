/**
 * The width of the smallest fixed-width integer, of 8, 16, 32 and 64 bits,
 * that holds a value of `bits` bits: 8 for a 4-bit bitmap field, 16 for a
 * 12-bit one, 32 for a `bitmap24`. Null past 64, which no integer holds.
 *
 * One rule for every site that asks it: a bitmap's backing integer, a bit
 * range's and a bitmap field's read type (ADR-007, ADR-034), the width a
 * composite is computed at (`CompositeType`), and an atomic constant's type.
 */
class HoldingWidth {
  static of(bits: number): number | null {
    return [8, 16, 32, 64].find((width) => bits <= width) ?? null;
  }
}

export default HoldingWidth;
