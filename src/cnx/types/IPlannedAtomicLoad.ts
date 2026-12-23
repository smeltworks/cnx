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
}

export default IPlannedAtomicLoad;
