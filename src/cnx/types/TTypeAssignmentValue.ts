import type IOperandType from "./IOperandType";

/**
 * What `ValidTypeAssignment` judges (#1498): a value the typer typed, or the reason it
 * has no type. An untyped value is a case the check decides, never a value
 * it skips (owner ruling, 2026-12-19).
 */
type TTypeAssignmentValue =
  | {
      readonly kind: "typed";
      readonly type: IOperandType;
      /**
       * Whether an operator computes it from operands of its own, which
       * ADR-024 evaluates at the destination's type operand by operand: its
       * category is that evaluation's to judge (E0810, #1754), not this one's
       */
      readonly evaluated: boolean;
    }
  /**
   * A header's value cnx cannot read -- an unreadable macro, a name a C or
   * C++ header declares whose type cnx does not read yet (#1788). ADR-024:
   * beside any other operand, it is left to C.
   */
  | { readonly kind: "leftToC" }
  /**
   * A literal the typer gives no type of its own: a struct or list literal,
   * which the place it lands in types, a string literal, and C's null. Each
   * is judged by its own rule (E0358, E0866, ADR-045's, ADR-046's)
   */
  | {
      readonly kind: "untypedLiteral";
      readonly literal: "struct" | "list" | "string" | "null";
    }
  /**
   * A compile-time number cnx gives no declared type: a length property
   * (ADR-058), a header's integer macro. It converts as a literal does.
   */
  | {
      readonly kind: "constant";
      /**
       * Which number it is: a length (ADR-058) or a header's integer macro,
       * or a header macro C defines as a Boolean (`#define ON true`), which
       * keeps that category (ADR-024)
       */
      readonly source: "length" | "integerMacro";
    }
  /**
   * A bare enum member, `RED`, which names its enum only through the place
   * it stands in (ADR-017): E0424 judges whether that place names its enum
   */
  | { readonly kind: "bareEnumMember" }
  /**
   * A cnx value the typer did not type. In a program 2.1 accepts it is a
   * compiler defect, never a pass; in one it rejects, the rule that rejects
   * it says why (a field the bitmap does not declare)
   */
  | { readonly kind: "cnxUntyped" };

export default TTypeAssignmentValue;
