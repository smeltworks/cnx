/** What a preprocessing run read, as its line markers say */
interface IRunReads {
  /** Each file it read, resolved, in the order it entered them */
  readonly files: readonly string[];
  /** The file each one was entered from, for each entered from a file */
  readonly includerOf: ReadonlyMap<string, string>;
  /**
   * Each one entered from no file: a header the command forces in
   * (`-include`, `-imacros`), or one the compiler reads before all
   */
  readonly forced: readonly string[];
}

export default IRunReads;
