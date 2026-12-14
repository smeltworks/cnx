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
   * uint8_t* const_bytes_t;`, kept apart from `type` as a C typedef's is
   */
  readonly isConst?: boolean;
}

export default ICppTypeAliasSymbol;
