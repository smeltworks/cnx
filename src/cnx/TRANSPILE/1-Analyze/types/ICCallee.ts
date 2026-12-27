import type TExpression from "../../../types/syntax/TExpression";
import type ICCalleeSignature from "./ICCalleeSignature";

/** A call to a C (or C++) function: what it is passed, and what it may reach */
interface ICCallee {
  readonly name: string;
  /**
   * Whether the call goes through a value of a C function-pointer type, so
   * `name` is the type's, or the value as written where a header spells the
   * type out
   */
  readonly isValue: boolean;
  readonly arguments: readonly TExpression[];
  /** Each declaration the call may reach: one, or a C++ overload set */
  readonly signatures: readonly ICCalleeSignature[];
}

export default ICCallee;
