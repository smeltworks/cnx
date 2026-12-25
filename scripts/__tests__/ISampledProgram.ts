/** A fixture, read for `CorpusSample` to choose from. */
interface ISampledProgram {
  /** Path from the repository root, e.g. `tests/adr-034/reads.test.cnx`. */
  readonly path: string;
  readonly source: string;
  /** What a server reports for it, or null when it transpiles. */
  readonly codes: readonly string[] | null;
}

export default ISampledProgram;
