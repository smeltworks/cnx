import type TExpression from "../../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";

/**
 * ADR-049 (#1414): where a chain's value is a whole atomic value that is then
 * read -- a name, or the postfix operation after which the chain names it
 * (`global.ticks`'s `.ticks`, `Clock.ticks`'s `.ticks`)
 */
type TAtomicReadSite = TExpression | TPostfixOpSyntax;

export default TAtomicReadSite;
