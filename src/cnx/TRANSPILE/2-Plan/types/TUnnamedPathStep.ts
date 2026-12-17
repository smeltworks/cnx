import type TExpression from "../../../types/syntax/TExpression";

/**
 * One step from an unnamed place's holder to the place (#2602): a member, or
 * an element. An element's index is read where the place is written; one
 * with a side effect is read once, into a temporary of its own C type.
 */
type TUnnamedPathStep =
  | { readonly kind: "member"; readonly name: string }
  | {
      readonly kind: "element";
      readonly index: TExpression;
      /** The index's C type when reading it has a side effect, else null */
      readonly onceCType: string | null;
    };

export default TUnnamedPathStep;
