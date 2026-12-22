import type ICBaseSymbol from "./ICBaseSymbol";
import type ICParameterInfo from "./ICParameterInfo";

/**
 * Symbol representing a C function definition or declaration.
 */
interface ICFunctionSymbol extends ICBaseSymbol {
  /** Discriminator narrowed to "function" */
  readonly kind: "function";

  /** Return type as string */
  readonly type: string;

  /** Function parameters */
  readonly parameters?: ReadonlyArray<ICParameterInfo>;

  /**
   * #2786: its parameter list as written, `int32_t values[2], ...`, "" for
   * C's `f()`; its type is read from it as a function typedef's is
   * (`CTypeIdentity.sameFunctionType`). Null where its declarator nests, a
   * function that returns a pointer to a function, whose own list is not read
   */
  readonly parameterList: string | null;

  /** Its parameter list ends in `...` */
  readonly isVariadic?: boolean;

  /** C's `f()`: declared with no prototype, so its parameters are not known */
  readonly isUnprototyped?: boolean;

  /** Whether this is a declaration (prototype) vs definition */
  readonly isDeclaration?: boolean;
}

export default ICFunctionSymbol;
