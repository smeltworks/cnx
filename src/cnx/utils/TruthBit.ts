/**
 * TruthBit -- the bit a value stores when it is written to one bit: C's truth
 * of it, 0 for zero and 1 for anything else.
 *
 * The one truth rule, for the bit `BitUtils.boolToInt` emits and the bit
 * E0872 judges (`RegisterAccessMode.isIgnoredValue`), so the diagnostic and
 * the emitted code cannot disagree (review of #2604). It names no C and no
 * register, so a pass that reads either imports it without reaching the C
 * emitters.
 */
class TruthBit {
  /** The bit `value` stores in one bit */
  static of(value: number): 0 | 1 {
    return value === 0 ? 0 : 1;
  }
}

export default TruthBit;
