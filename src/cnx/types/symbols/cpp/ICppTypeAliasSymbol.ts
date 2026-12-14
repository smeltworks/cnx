import type ICppBaseSymbol from "./ICppBaseSymbol";

/**
 * Symbol representing a C++ type alias (using X = Y).
 */
interface ICppTypeAliasSymbol extends ICppBaseSymbol {
  /** Discriminator narrowed to "type" */
  readonly kind: "type";

  /** The underlying type being aliased (optional, may not be parsed) */
  readonly type?: string;

  /** The dimensions an array typedef adds (`typedef uint8_t Buf[4];`) */
  readonly arrayDimensions?: ReadonlyArray<number | string>;

  /**
   * The alias names a function type: `typedef void Fn(int &);`, or
   * `using Fn = void(int);`, whose `type` is not recorded. Read from the
   * declarator, never guessed from `type`.
   */
  readonly isFunctionType?: true;
}

export default ICppTypeAliasSymbol;
