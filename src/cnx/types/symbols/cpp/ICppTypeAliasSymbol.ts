import type ICppBaseSymbol from "./ICppBaseSymbol";

/**
 * Symbol representing a C++ type alias (using X = Y).
 */
interface ICppTypeAliasSymbol extends ICppBaseSymbol {
  /** Discriminator narrowed to "type" */
  readonly kind: "type";

  /** The underlying type being aliased (optional, may not be parsed) */
  readonly type?: string;

  /**
   * #2541: what an aliased pointer points to is const, `typedef const
   * uint8_t* const_bytes_t;`, kept apart from `type` as a C typedef's is;
   * for an alias of a name, the named type itself, `typedef const bytes_t
   * fixed_t;`
   */
  readonly isConst?: boolean;

  /**
   * The pointer the typedef names is itself const: its declarator's last `*`
   * is `* const` (`typedef const char* const fixed_name_t`). A parameter of
   * the typedef does not see it; a pointer to one does, as `fixed_name_t*`
   * is `char* const*`.
   */
  readonly isConstPointer?: boolean;
}

export default ICppTypeAliasSymbol;
