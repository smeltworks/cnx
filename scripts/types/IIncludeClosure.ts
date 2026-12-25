/** Every file an analysis of one C file can read, and a hash of them all. */
interface IIncludeClosure {
  /** The absolute paths found: the C file and every header it can reach. */
  readonly files: ReadonlySet<string>;
  /** A hash over each of those paths, in the order found, with its content. */
  readonly digest: string;
}

export default IIncludeClosure;
