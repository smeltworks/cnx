import type ISyntaxNode from "./ISyntaxNode";
import type TBinaryOperator from "./TBinaryOperator";
import type TCompoundOperator from "./TCompoundOperator";
import type TExpression from "./TExpression";

/**
 * What a compound assignment means beyond its value (#1498). ADR-024 makes
 * `t op<- e` the assignment `t <- t op e`, and 1.2 lowers it so: the
 * assignment's value is that binary, which every rule about a value reads.
 * This is the rest, read only where a compound's own meaning is the
 * subject -- the target is one location, read once and written once, which
 * render keeps (a single evaluation, ADR-049's read-modify-write), and which
 * ADR-007's and ADR-035's E0857 require of the target.
 */
interface ICompoundWriteSyntax {
  /** The operator written, `+<-` */
  readonly operator: TCompoundOperator;
  /** The binary operator it applies, `+` */
  readonly binary: TBinaryOperator;
  /** `e`, as written: the binary's right operand before any grouping */
  readonly operand: TExpression;
  readonly operatorSpan: ISyntaxNode["span"];
}

export default ICompoundWriteSyntax;
