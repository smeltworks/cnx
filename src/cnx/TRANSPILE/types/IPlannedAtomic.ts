import type IAtomicAccess from "../../types/IAtomicAccess";
import type TAtomicForm from "./TAtomicForm";
import type IExclusiveAccess from "./IExclusiveAccess";

/**
 * ADR-049: 2.2's decision for one atomic write -- a read-modify-write, or a
 * store wider than the target's word (#1414) -- its form, what
 * the atomic value is accessed as, which picks the exclusive-access intrinsic
 * and the retry loop's types (#1179, #2200), and the C type a retry loop
 * holds the written value in (`__operand`)
 */
interface IPlannedAtomic extends IAtomicAccess {
  readonly form: TAtomicForm;
  readonly operandCType: string;
  /** The exclusive access an `ldrex-strex` form makes; null for any other form */
  readonly exclusive: IExclusiveAccess | null;
  /**
   * ADR-049 Q4 (#1414): a plain `<-` storing the whole value, which is
   * atomic only where the target's word cannot hold it; false for a
   * read-modify-write
   */
  readonly whole: boolean;
}

export default IPlannedAtomic;
