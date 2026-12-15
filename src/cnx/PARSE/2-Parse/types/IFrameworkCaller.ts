import type IFrameworkCall from "./IFrameworkCall";

/** ADR-015: a C or C++ function the build compiles that calls a name the program may define */
interface IFrameworkCaller {
  /** The file the build compiles that defines it */
  readonly file: string;
  readonly name: string;
  /** Its calls, in the order its body makes them */
  readonly calls: readonly IFrameworkCall[];
}

export default IFrameworkCaller;
