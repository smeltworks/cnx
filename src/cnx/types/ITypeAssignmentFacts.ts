import type TEnumValueKind from "./TEnumValueKind";

/**
 * What 2.1 knows of a value or a place besides its type, which a type does
 * not say (#1498): the struct it is, the C pointer it is or holds -- a
 * variable C holds through a pointer is spelled as its struct (ADR-046) --
 * and the number it is. `ValidTypeAssignment` decides each pair from them; each fact is
 * answered once, by the rule that owns it.
 */
interface ITypeAssignmentFacts {
  /** The struct it is, by the name 2.1 settled; null for any other type */
  readonly struct: string | null;
  /** The C pointer it is or holds, as a message names it; null for none */
  readonly pointer: {
    readonly text: string;
    /** Where C declares it: the handle's type, or the header variable */
    readonly declared: string;
  } | null;
  /**
   * The number it is: a value's name ("an integer"), a place's type
   * ("u32"). Null for a value or a place that is no number
   */
  readonly number: string | null;
  /**
   * A value: true for a string, false for a value cnx knows is none, null
   * where cnx cannot tell (`OperandTyper.isStringValue`). A place: whether
   * a whole `string<N>` lands there, not one element of a list of them
   */
  readonly string: boolean | null;
  /**
   * A value's kind as ADR-017 reads it; unresolved for a place. A member
   * path that names nothing is a value of no enum (`other`)
   */
  readonly enumValue: TEnumValueKind;
  /** The enum a place is, by the name 2.1 settled; null for any other */
  readonly enumType: string | null;
}

export default ITypeAssignmentFacts;
