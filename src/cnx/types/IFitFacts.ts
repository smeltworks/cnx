/**
 * What 2.1 knows of a value or a place besides its type, which a type does
 * not say (#1498): the struct it is, the C pointer it is or holds -- a
 * variable C holds through a pointer is spelled as its struct (ADR-046) --
 * and the number it is. `TypeFit` decides each pair from them; each fact is
 * answered once, by the rule that owns it.
 */
interface IFitFacts {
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
  /** Whether a value is a string, which no struct or number holds */
  readonly string: boolean;
}

export default IFitFacts;
