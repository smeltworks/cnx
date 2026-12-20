import type IAssignmentSyntax from "../types/syntax/IAssignmentSyntax";
import type TExpression from "../types/syntax/TExpression";

/**
 * What an assignment writes after its operator, as written: `e` in `t <- e`
 * and in `t +<- e`. 1.2 lowers a compound's value to its operation, `t + e`
 * (ADR-024), which every rule judges; the C keeps the compound's own form,
 * `t += e`, which evaluates `t` once, so 2.2 and 2.3 render this instead.
 */
class WrittenOperand {
  static of(site: IAssignmentSyntax): TExpression {
    return site.compound === null ? site.value : site.compound.operand;
  }
}

export default WrittenOperand;
