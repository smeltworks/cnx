/** Every file an analysis of one C file can read, and a hash of them all. */
interface IIncludeClosure {
  /** The absolute paths found: the C file and every header it can reach. */
  readonly files: ReadonlySet<string>;
  /**
   * A hash over each path looked for, in order, with its content, or that
   * nothing is there.
   */
  readonly digest: string;
}

export default IIncludeClosure;
