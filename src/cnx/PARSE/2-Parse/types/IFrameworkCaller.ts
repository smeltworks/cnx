import type IFrameworkUncreditedCall from "./IFrameworkUncreditedCall";
import type TFrameworkFlow from "./TFrameworkFlow";

/** ADR-015: a C or C++ function the build compiles that calls a name the program may define */
interface IFrameworkCaller {
  /** The file the build compiles that defines it */
  readonly file: string;
  readonly name: string;
  /** The ways through its body, by the calls that may call the program's functions */
  readonly body: TFrameworkFlow;
  /** Each call its body makes by one of the names that calls none of the program's functions */
  readonly uncredited: readonly IFrameworkUncreditedCall[];
}

export default IFrameworkCaller;
