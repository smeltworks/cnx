import type ICnxLaunch from "./ICnxLaunch";
import type ITest from "./ITest";

/** One launch that cnx must refuse, and the tests whose errors it prints. */
interface IErrorLaunch extends ICnxLaunch {
  readonly tests: readonly ITest[];
}

export default IErrorLaunch;
