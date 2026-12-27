/** A file that the last run of the tests generated, for a check that reads it. */
interface IWrittenFile {
  /** Absolute */
  readonly path: string;
  /** The `.cnx` file that it is of, absolute */
  readonly source: string;
  /** Where its includes are found, besides its own folder */
  readonly folders: readonly string[];
}

export default IWrittenFile;
