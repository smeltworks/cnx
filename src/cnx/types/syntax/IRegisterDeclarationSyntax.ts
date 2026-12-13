import type TOverflowBehavior from "../TOverflowBehavior";
import type TRegisterAccessMode from "../TRegisterAccessMode";
import type IOverflowBoundsSyntax from "./IOverflowBoundsSyntax";
import type ISyntaxNode from "./ISyntaxNode";
import type TExpression from "./TExpression";
import type TTypeSyntax from "./TTypeSyntax";

/**
 * `register Name { offset access type member, ... }` -- a register TYPE
 * (ADR-072 Part 1). It has no address; each instance supplies one.
 */
interface IRegisterDeclarationSyntax extends ISyntaxNode {
  readonly name: string;
  readonly members: ReadonlyArray<
    ISyntaxNode & {
      readonly name: string;
      readonly type: TTypeSyntax;
      readonly access: TRegisterAccessMode;
      readonly offset: TExpression;
      /** ADR-072: the entry index of the offset group it shares, or null */
      readonly group: number | null;
      /**
       * ADR-044: the `clamp` or `wrap` written on the member's type, and
       * its bounds. The grammar takes none on a register member yet, so 1.2
       * lowers null; this field is where the rule lands (#2726 review)
       */
      readonly overflow: TOverflowBehavior | null;
      readonly overflowBounds: IOverflowBoundsSyntax | null;
    }
  >;
}

export default IRegisterDeclarationSyntax;
