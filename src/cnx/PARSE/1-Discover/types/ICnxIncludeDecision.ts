import type IDiscoveredFile from "./IDiscoveredFile";

/**
 * #2745: one `.cnx` include of a file, as 1.1 decided it: where its spelling
 * resolved, and the file found there. Discovery decides these first, since
 * the run's closure, and so which headers the run writes, comes from them.
 * It resolves the file's other includes after, and reads these then.
 */
interface ICnxIncludeDecision {
  /** Where the spelling resolved, as the search found it; null for nowhere */
  readonly resolved: string | null;
  /** The file discovered there; null when there was none */
  readonly file: IDiscoveredFile | null;
}

export default ICnxIncludeDecision;
