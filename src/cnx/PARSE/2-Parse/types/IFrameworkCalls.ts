import type IFrameworkCaller from "./IFrameworkCaller";
import type IFrameworkNameUse from "./IFrameworkNameUse";

/**
 * ADR-015: what the C and C++ files a build compiles call of the names the
 * program's functions may have
 */
interface IFrameworkCalls {
  /** Each function whose calls were read, with the calls */
  readonly callers: readonly IFrameworkCaller[];
  /**
   * Each name some file uses in a way that was not read: as a value, from a
   * function a jump runs through, from a file that could not be read, or
   * where the file may mean another function by it. A function of the
   * program with one of these names may be called from anywhere. Each is
   * given with the first file that uses it so.
   */
  readonly unfollowed: readonly IFrameworkNameUse[];
  /**
   * Each of the program's function names a file defines a function by
   * itself, at file scope: its calls of the name are its own function's
   */
  readonly defined: readonly string[];
}

export default IFrameworkCalls;
