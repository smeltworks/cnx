/**
 * ADR-049 Q2/Q4 (#1414): how 2.2 decided an atomic value wider than the
 * target's word is read -- through the generated helper named `helper`,
 * which reads the value, of C type `cType`, with interrupts masked
 * (`masked`), or through the GNU `__atomic_load` builtin, which calls
 * libatomic for a type the word cannot hold
 */
interface IPlannedAtomicLoad {
  readonly helper: string;
  readonly cType: string;
  readonly masked: boolean;
  /**
   * The C name of the type this file declares that the helper reads -- an
   * enum -- which it follows in the output, since C cannot declare an enum
   * ahead of its definition. Null for a type declared before every helper:
   * a C type, or one a header the file includes declares.
   */
  readonly follows: string | null;
}

export default IPlannedAtomicLoad;
