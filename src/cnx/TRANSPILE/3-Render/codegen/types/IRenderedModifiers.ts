/**
 * The declaration modifiers a variable is emitted with, already rendered.
 *
 * Every field is the C text INCLUDING its trailing space, or `""` -- so a
 * declaration is assembled by concatenation and an absent modifier
 * contributes nothing. There is one `volatile` field, not one per modifier:
 * an `atomic` binding is C's `volatile` exactly as a `volatile` one is
 * (ADR-049, `VariableModifierBuilder.isCVolatile`), so an arm that writes a
 * declaration writes one field, and cannot write the qualifier twice.
 *
 * #1445: extracted because `StringDeclHelper` declared it a second time, as
 * `IStringDeclModifiers`, with the same string fields -- so the #1642 fix
 * (a bounded string with an initializer was dropping `atomic`/`volatile`) had
 * to be reasoned about across two declarations of one shape.
 *
 * ## Not to be confused with `IVariableFormatInput`'s `IVariableModifiers`
 *
 * That one holds the written modifiers as BOOLEANS -- `isConst`, `isAtomic`,
 * `isVolatile`, `isExtern` -- for the formatter that decides their order. This
 * one holds the decided text. Both spellings are needed and the distinction is
 * which side of the ordering decision you are on; naming this one
 * `IVariableModifiers` too, as the deleted declaration effectively did, put two
 * different shapes under one name in one directory.
 */
interface IRenderedModifiers {
  /** `"const "` or `""` */
  const: string;
  /** `"volatile "` for an `atomic` or `volatile` binding, or `""` */
  volatile: string;
  /** `"extern "` for a top-level const in C++, or `""` */
  extern: string;
}

export default IRenderedModifiers;
