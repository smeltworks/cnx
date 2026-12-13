import type TStatement from "../../../types/syntax/TStatement";

type TReturnStatement = Extract<TStatement, { kind: "return" }>;

/** Every return ends the path it is on */
const EVERY_RETURN = (): boolean => true;

/**
 * Which statements no path runs past, for every analysis that asks: a branch
 * that ends its path does not reach the join after it, so what it assigned,
 * or left unassigned, says nothing there; and a function whose body ends
 * every path never falls off its end (ADR-067).
 *
 * The structure is one rule. What counts as a return that ends a path is the
 * caller's: ADR-067 asks for one that returns a value.
 */
class Termination {
  /**
   * A statement no path runs past. A loop whose body may not run, or a
   * switch that may match no case, is not one: a return inside it may never
   * run (#2348 review). cnx has no break or continue (ADR-026), so a loop's
   * body has no early exit to reason about.
   */
  static isTerminal(
    statement: TStatement,
    returnEnds: (statement: TReturnStatement) => boolean = EVERY_RETURN,
  ): boolean {
    switch (statement.kind) {
      case "return":
        return returnEnds(statement);
      case "if":
        // Only with an `else`, and both branches ending. `else if` chains
        // recurse through the else branch.
        return (
          statement.whenFalse !== null &&
          Termination.isTerminal(statement.whenTrue, returnEnds) &&
          Termination.isTerminal(statement.whenFalse, returnEnds)
        );
      case "switch":
        // Only with a `default`, and every case and the default ending
        return (
          statement.defaultCase !== null &&
          statement.cases.every((switchCase) =>
            Termination.anyTerminal(switchCase.body.statements, returnEnds),
          ) &&
          Termination.anyTerminal(
            statement.defaultCase.body.statements,
            returnEnds,
          )
        );
      case "doWhile":
        // The body always runs at least once
        return Termination.anyTerminal(statement.body.statements, returnEnds);
      case "forever":
        // ADR-068: a `forever` loop is divergent, so control never passes
        // beyond it, as after an unconditional return. ADR-069 (#849) reuses
        // it as the divergence primitive. `forever` is void-only (E0705), so
        // a non-void function holding one gets E0705, not E0704.
        return true;
      case "block":
        return Termination.anyTerminal(statement.statements, returnEnds);
      case "critical":
        return Termination.anyTerminal(statement.body.statements, returnEnds);
      // The body of a `while` or `for` may not run; the rest hold no
      // statement and are not a return
      case "while":
      case "for":
      case "variableDeclaration":
      case "constructorDeclaration":
      case "assignment":
      case "expression":
      case "missing":
        return false;
      default: {
        const unplaced: never = statement;
        return unplaced;
      }
    }
  }

  /**
   * Whether a statement of `statements` is one no path runs past: the ones
   * after it are unreachable
   */
  static anyTerminal(
    statements: readonly TStatement[],
    returnEnds: (statement: TReturnStatement) => boolean = EVERY_RETURN,
  ): boolean {
    return statements.some((statement) =>
      Termination.isTerminal(statement, returnEnds),
    );
  }
}

export default Termination;
