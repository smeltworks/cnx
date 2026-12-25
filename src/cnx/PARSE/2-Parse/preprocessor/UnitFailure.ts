import CaughtError from "../../../utils/CaughtError";
import ExecFailure from "../../../utils/ExecFailure";

/** The longest a compiler may print nothing for a file the build compiles */
const SILENT_SECONDS = 60;

/** The most a file the build compiles may preprocess to: a framework's are large */
const UNIT_BUFFER = 256 * 1024 * 1024;

/**
 * A header the compiler did not find, as GCC (`name: No such file or
 * directory`) and Clang (`'name' file not found`) print it
 */
const MISSING_HEADER =
  /fatal error: (?:'([^'\n]+)' file not found|([^\n]+?): No such file or directory)/;

/** A compiler's error, the text after its location: GCC and Clang alike */
const COMPILER_ERROR = /\b(?:fatal )?error: ([^\n]+)/;

/**
 * ADR-010, E0975: why a file the build compiles could not be preprocessed,
 * read from its run's failure. Each reason names no path of the machine the
 * run is on, so the error reads the same wherever the project sits.
 */
class UnitFailure {
  static readonly SILENCE_MILLISECONDS = SILENT_SECONDS * 1000;
  static readonly BUFFER = UNIT_BUFFER;

  /** Why the run that threw `error` read nothing */
  static why(error: unknown): string {
    const code = CaughtError.systemCodeOf(error);
    if (code === "ERR_CHILD_PROCESS_STDIO_MAXBUFFER") {
      return `its compiler prints more than ${UNIT_BUFFER / (1024 * 1024)} MiB for it`;
    }
    if (code === "ENOENT" || code === "EACCES") {
      return "its compiler cannot be run";
    }
    if (UnitFailure.wasStopped(error)) {
      return `its compiler prints nothing for ${SILENT_SECONDS} seconds`;
    }
    const stderr = ExecFailure.of(error).stderr ?? "";
    const header = MISSING_HEADER.exec(stderr);
    if (header !== null) {
      return `a header it includes, '${header[1] ?? header[2]}', is not found`;
    }
    // The error without where it is, whose path is the machine's
    const said = COMPILER_ERROR.exec(stderr);
    return said === null
      ? "its compiler fails on it"
      : `its compiler fails on it: ${said[1].trim()}`;
  }

  /** Whether the run was stopped at its limit */
  private static wasStopped(error: unknown): boolean {
    return (
      typeof error === "object" &&
      error !== null &&
      "killed" in error &&
      error.killed === true
    );
  }
}

export default UnitFailure;
