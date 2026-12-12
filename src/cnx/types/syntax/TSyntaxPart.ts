import type IOverflowBoundsSyntax from "./IOverflowBoundsSyntax";
import type TExpression from "./TExpression";
import type TOverflowBehavior from "../TOverflowBehavior";
import type TTypeSyntax from "./TTypeSyntax";

/** One outermost type or expression a declaration, statement or type holds */
type TSyntaxPart =
  | {
      readonly kind: "expression";
      readonly expression: TExpression;
      /**
       * A dimension, an enum value or a `clamp`/`wrap` bound: a constant
       * expression 1.4 settles and spells (ADR-023, ADR-044, #1863), so 2.3
       * writes no type inside it
       */
      readonly constant: boolean;
    }
  | {
      readonly kind: "type";
      readonly type: TTypeSyntax;
      /**
       * ADR-044: the `clamp` or `wrap` written on this type -- a variable's,
       * a struct field's, a parameter's, a function's result's, a cast's --
       * or null where none is written or the grammar takes none (#1988)
       */
      readonly overflow: TOverflowBehavior | null;
      /**
       * ADR-044: the bounds that modifier carries, `clamp(low, high)`; null
       * where none are written. `TypeParts.inside` gives them as parts.
       */
      readonly overflowBounds: IOverflowBoundsSyntax | null;
    };

export default TSyntaxPart;
