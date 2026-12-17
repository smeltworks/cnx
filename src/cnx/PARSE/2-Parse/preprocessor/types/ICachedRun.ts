/**
 * #1844: what makes a cached run's outcome still true -- every file it read,
 * each with the mtime it had then, and where a file added would be found
 * ahead of one of them
 */
interface ICachedRun {
  /** The files it read, as `[path, mtimeMs]` pairs */
  readonly deps: readonly (readonly [string, number])[];
  /**
   * Where a file added would be found ahead of one in `deps` -- the same name
   * in an earlier directory of its search path. None of them existed.
   */
  readonly absent: readonly string[];
}

export default ICachedRun;
