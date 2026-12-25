import type ICppBaseSymbol from "./ICppBaseSymbol";
import type ICppParameterInfo from "./ICppParameterInfo";

/**
 * Symbol representing a C++ function or method.
 */
interface ICppFunctionSymbol extends ICppBaseSymbol {
  /** Discriminator narrowed to "function" */
  readonly kind: "function";

  /** Return type as string */
  readonly type: string;

  /** Function parameters */
  readonly parameters?: ReadonlyArray<ICppParameterInfo>;

  /** Its parameter list ends in `...` */
  readonly isVariadic?: boolean;

  /**
   * It is declared as a pointer to a function, `uint32_t (*hook)(uint32_t)`: a
   * variable that holds one, recorded as the function a call through it reaches
   */
  readonly isPointer?: boolean;

  /** Whether this is a declaration vs definition */
  readonly isDeclaration?: boolean;

  /** A member function declared `const`, which leaves its object unwritten */
  readonly isConstMember?: boolean;
}

export default ICppFunctionSymbol;
