import CaughtError from "../../utils/CaughtError";

/**
 * A failed read of a folder or a file that a search passes over (#2938): the
 * path went, or the run may not read it. Any other failure is a defect or
 * the machine's, and is not caught.
 */
class UnreadablePath {
  private static readonly CODES: ReadonlySet<string> = new Set([
    "ENOENT",
    "ENOTDIR",
    "EACCES",
    "EPERM",
  ]);

  /** Whether `error` says the path went or may not be read */
  static says(error: unknown): boolean {
    const code = CaughtError.systemCodeOf(error);
    return code !== null && UnreadablePath.CODES.has(code);
  }
}

export default UnreadablePath;
