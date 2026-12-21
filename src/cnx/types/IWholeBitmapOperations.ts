import type IAssignmentSyntax from "./syntax/IAssignmentSyntax";
import type TExpression from "./syntax/TExpression";
import type IComputedOperation from "./IComputedOperation";

/**
 * ADR-034: which operations of one file are whole-bitmap operations, each
 * with the C name of the bitmap whose width it is computed at. 2.1 decides
 * it once (`WholeBitmapOperations`); 2.1's known-bits fold and 2.2's plan
 * read it.
 */
interface IWholeBitmapOperations {
  /** Each binary level and `~` that is one, every link of a level alike */
  readonly operations: ReadonlyMap<TExpression, string>;
  /** Each compound assignment whose operation is one */
  readonly compounds: ReadonlyMap<IAssignmentSyntax, string>;
  /**
   * The type each of those operations is computed in. A compound's is its
   * operation's, `site.value` (ADR-024)
   */
  readonly computed: ReadonlyMap<TExpression, IComputedOperation>;
}

export default IWholeBitmapOperations;
