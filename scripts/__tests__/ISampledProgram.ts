import type IFileConfig from "../../src/cli/types/IFileConfig";

/** A fixture, read for `CorpusSample` to choose from. */
interface ISampledProgram {
  /** Path from the repository root, e.g. `tests/adr-034/reads.test.cnx`. */
  readonly path: string;
  readonly source: string;
  /** Of the project a server has it in. */
  readonly config: IFileConfig;
  /** What a server reports for it, or null when it transpiles. */
  readonly codes: readonly string[] | null;
}

export default ISampledProgram;
