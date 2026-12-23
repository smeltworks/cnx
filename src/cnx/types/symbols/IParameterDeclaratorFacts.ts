/**
 * What a header parameter's declarator says that its type string cannot
 * carry: one set of facts for a C header's parameter and a C++ one's (#2745),
 * from their lowering to the symbol 1.3 records.
 */
interface IParameterDeclaratorFacts {
  /**
   * #1619: every `[...]` of an array parameter: `g[4][8]` is `[4, 8]`. A
   * literal is the size C reads (`010` is 8), any other size its text, and
   * `[]` is `""`. Only the first decays; the rest are part of the type.
   */
  readonly arrayDimensions?: ReadonlyArray<number | string>;

  /**
   * #1619: the declarator nests (`(*f)(void)`, `(*rows)[4]`), so the parameter
   * is a pointer to a function or to an array, which `type` does not spell.
   */
  readonly isNestedDeclarator?: boolean;

  /**
   * #2348 review: the nested declarator is a pointer to a function
   * (`(*make)(void)`), and `type` is what that function returns
   */
  readonly isFunctionPointer?: boolean;
  /**
   * #1498: the parameter list of the function it points to, as written,
   * `(void)` of `(*make)(void)`; its function type is `type` with it
   */
  readonly functionParameters?: string;

  /** #1619: the pointee is `volatile`, which `type` does not spell */
  readonly isVolatile?: boolean;

  /**
   * #1498 review: an array parameter's element is a pointer that is itself
   * const, `char *const names[2]`, so the callee writes no element. `type`
   * does not spell it: the qualifiers after a parameter's last `*` are its
   * own copy's (`withQualifiedPointers`), but an array's are its element's.
   */
  readonly constPointerElement?: boolean;
}

export default IParameterDeclaratorFacts;
