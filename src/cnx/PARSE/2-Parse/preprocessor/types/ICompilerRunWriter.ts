/**
 * How the compiler run makes the files of its own: the directory it has its
 * dependency list written in, and the empty files it reads an include found
 * nowhere as (`MissingHeaderStandIns`). 3.1 Write's, which the host passes in,
 * since 1.2 may not import a later pass (as `ICacheWriter`).
 */
interface ICompilerRunWriter {
  /**
   * A new directory under the system's temporary one, named from `prefix`,
   * that only this user can read or write
   */
  readonly temporaryDirectory: (prefix: string) => string;
  /** Create `path` and its parents */
  readonly directory: (path: string) => void;
  /** Write `content` to `path`, creating its directory */
  readonly file: (path: string, content: string) => void;
  /** Delete the directory at `path` and everything in it */
  readonly deleteDirectory: (path: string) => void;
}

export default ICompilerRunWriter;
