import type ICParameterInfo from "../../../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../../../types/symbols/cpp/ICppParameterInfo";

/** One declaration a call to a C (or C++) function may reach: what it takes */
interface ICCalleeSignature {
  readonly parameters: ReadonlyArray<ICParameterInfo | ICppParameterInfo>;
  /**
   * Its parameter list as its header writes it, `int first, ...`; null where
   * none is recorded, a C++ function's or one its header's parser could not
   * read all of
   */
  readonly parameterList: string | null;
  /** Arguments past `parameters` fill the callee's `...` */
  readonly isVariadic: boolean;
  /** C's `f()`: it does not say which arguments it takes */
  readonly isUnprototyped: boolean;
  /** What it returns, as the header writes it; null when the header does not say */
  readonly returnType: string | null;
}

export default ICCalleeSignature;
