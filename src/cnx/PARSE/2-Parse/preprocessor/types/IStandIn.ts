/**
 * Where one name a header includes, and the compiler finds nowhere, is read
 * as an empty file (`MissingHeaderStandIns`)
 */
interface IStandIn {
  /** The directory the compiler searches for it, after every real one */
  readonly searched: string;
  /** Each directory its empty file needs, the searched one first */
  readonly directories: readonly string[];
  /** Its empty file */
  readonly file: string;
}

export default IStandIn;
