import IToolFailure from "./IToolFailure";

/** What the MISRA analysis of one C file found. */
interface IMisraResult {
  /** What fails the build. Empty when the file is clean. */
  readonly failures: readonly IToolFailure[];
  /** The files cppcheck says it read. */
  readonly filesRead: readonly string[];
}

export default IMisraResult;
