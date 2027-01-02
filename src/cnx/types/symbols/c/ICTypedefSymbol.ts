import type ICBaseSymbol from "./ICBaseSymbol";

/**
 * Symbol representing a C typedef.
 */
interface ICTypedefSymbol extends ICBaseSymbol {
  /** Discriminator narrowed to "type" */
  readonly kind: "type";

  /**
   * The underlying type being aliased. Absent where GCC's `mode` attribute
   * gives the typedef a type its specifiers do not spell: avr-libc's
   * `typedef unsigned int uint8_t __attribute__((__mode__(__QI__)));`
   */
  readonly type?: string;

  /**
   * #1668 (C20): the declarator's array dimensions -- `typedef float vec3[3]`
   * is `[3]` -- so a variable of the typedef is an array, and subscripting it
   * is element access, not a bit of a scalar.
   */
  readonly arrayDimensions?: ReadonlyArray<number | string>;

  /**
   * #1619: `const` among the typedef's specifiers (`typedef const uint8_t
   * CByte`, `typedef const char *cstr_t`); a declarator's `* const` is not it
   */
  readonly isConst?: boolean;

  /**
   * The pointer the typedef names is itself const: its declarator's last `*`
   * is `* const` (`typedef const char* const fixed_name_t`). A parameter of
   * the typedef does not see it; a pointer to one does, as `fixed_name_t*`
   * is `char* const*`.
   */
  readonly isConstPointer?: boolean;

  /**
   * The typedef names a function type, `typedef uint8_t Handler(int32_t);`,
   * which no value has and which C reads as a pointer to the function in a
   * parameter. Read from the declarator, never guessed from `type`.
   */
  readonly isFunctionType?: true;
}

export default ICTypedefSymbol;
