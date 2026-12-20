/**
 * The compound assignment a level is the value of, if any. ADR-024 makes
 * `t op<- e` the operation `t op e`, so 2.1 judges that level like any
 * other; only a diagnostic's wording asks this, to name the operator as it
 * was written (`+<-`) and to write the assignment out in its help.
 */

import type ICompoundWriteSyntax from "../../../types/syntax/ICompoundWriteSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type IValueSite from "../../../types/IValueSite";

class CompoundValue {
  /** The compound `level` is the whole value of, or null */
  static of(
    level: TExpression,
    sites: ReadonlyMap<TExpression, IValueSite>,
  ): ICompoundWriteSyntax | null {
    const at = sites.get(level)?.site;
    return at?.kind === "assignment" && at.assignment.value === level
      ? at.assignment.compound
      : null;
  }

  /** `level` as written: a compound's whole assignment, `a <<<- 9` */
  static writtenText(
    level: TExpression,
    sites: ReadonlyMap<TExpression, IValueSite>,
  ): string {
    const at = sites.get(level)?.site;
    return at?.kind === "assignment" &&
      at.assignment.value === level &&
      at.assignment.compound !== null
      ? at.assignment.written
      : level.written;
  }

  /** Operator `index` of `level` as written: a compound's own, `+<-` */
  static writtenOperator(
    level: Extract<TExpression, { kind: "binary" }>,
    index: number,
    sites: ReadonlyMap<TExpression, IValueSite>,
  ): string {
    const operator = level.operators[index] ?? "";
    return index === 0
      ? (CompoundValue.of(level, sites)?.operator ?? operator)
      : operator;
  }
}

export default CompoundValue;
