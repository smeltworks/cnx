import type ISyntaxNode from "./ISyntaxNode";
import type ICompoundWriteSyntax from "./ICompoundWriteSyntax";
import type TExpression from "./TExpression";

/**
 * `target <- value` -- a statement, a for-header init or a for update. A
 * compound `t op<- e` is lowered as ADR-024 states it, `t <- t op e`: its
 * value is that binary, and `compound` holds what the value does not
 */
interface IAssignmentSyntax extends ISyntaxNode {
  /** The lowered `assignmentTarget`: an identifier, a root or a postfix chain */
  readonly target: TExpression;
  /** Where the operator is written, `<-` or a compound one */
  readonly operatorSpan: ISyntaxNode["span"];
  readonly value: TExpression;
  /** Null for `<-`; for a compound, its operator and its written operand */
  readonly compound: ICompoundWriteSyntax | null;
}

export default IAssignmentSyntax;
