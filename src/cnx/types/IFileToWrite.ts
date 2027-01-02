/**
 * A file to write: where, what, and the tree it belongs to. The port follows
 * no symbolic link that would take the write outside `within` (#2861).
 */
interface IFileToWrite {
  readonly path: string;
  readonly content: string;
  /**
   * The directory `path` is in or below, from which each name on the way to
   * it is examined. The directory itself is not: it is where the run was
   * pointed, however it is reached.
   */
  readonly within: string;
}

export default IFileToWrite;
