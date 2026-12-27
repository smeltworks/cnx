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

  /**
   * `type` with the qualifiers its declaration writes first, `const char*` for
   * a `char*`: part of the function's own type (`FunctionPointerSpelling`).
   * Absent where it writes none
   */
  readonly qualifiedType?: string;

  /** Function parameters */
  readonly parameters?: ReadonlyArray<ICParameterInfo>;

  /**
   * #2786: its parameter list as written, `int32_t values[2], ...`, "" for
   * C's `f()`; its type is read from it as a function typedef's is
   * (`CTypeIdentity.sameFunctionType`). Null where its header's parser could
   * not read all of it, so how many parameters it has is not known
   */
  readonly parameterList: string | null;

  /** Its parameter list ends in `...` */
  readonly isVariadic?: boolean;

  /** C's `f()`: declared with no prototype, so its parameters are not known */
  readonly isUnprototyped?: boolean;

  /**
   * It is a variable, `uint32_t counts[2] PLACED;`: the macro behind its
   * declarator makes the parser read a function's definition
   */
  readonly isVariable?: boolean;

  /** Whether this is a declaration (prototype) vs definition */
  readonly isDeclaration?: boolean;
}

export default ICFunctionSymbol;
