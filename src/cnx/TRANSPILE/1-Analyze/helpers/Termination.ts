import type TStatement from "../../../types/syntax/TStatement";

/**
 * Which statements no path runs past, for every analysis that joins the
 * states its branches end in: a branch that returns does not reach the
 * join, so what it assigned, or left unassigned, says nothing there.
 */
class Termination {
  /**
   * A statement no path runs past: a return, a block holding one, or an `if`
   * whose two branches each are one. A return inside a loop or a switch may
   * never run, so it is not one (#2348 review).
   */
  static alwaysReturns(statement: TStatement): boolean {
    switch (statement.kind) {
      case "return":
        return true;
      case "block":
        return Termination.anyReturns(statement.statements);
      case "if":
        return (
          statement.whenFalse !== null &&
          Termination.alwaysReturns(statement.whenTrue) &&
          Termination.alwaysReturns(statement.whenFalse)
        );
      default:
        return false;
    }
  }

  /** Whether a statement of `statements` is one no path runs past */
  static anyReturns(statements: readonly TStatement[]): boolean {
    return statements.some((statement) => Termination.alwaysReturns(statement));
  }
}

export default Termination;
