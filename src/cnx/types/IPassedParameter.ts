import type ICParameterInfo from "./symbols/c/ICParameterInfo";
import type ICppParameterInfo from "./symbols/cpp/ICppParameterInfo";

/** A header function's parameter, and what it is for one argument of a call */
interface IPassedParameter {
  /** As its header declares it */
  readonly declared: ICParameterInfo | ICppParameterInfo;
  /**
   * As C takes the argument for it: an array parameter is a pointer where the
   * argument is one, and is itself where the argument is a whole array
   */
  readonly passedFor: ICParameterInfo | ICppParameterInfo;
}

export default IPassedParameter;
