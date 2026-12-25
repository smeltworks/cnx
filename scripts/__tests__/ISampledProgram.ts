import type IFileConfig from "../../src/cli/types/IFileConfig";

/** A fixture, read for `CorpusSample` to choose from. */
interface ISampledProgram {
  /** Path from the repository root, e.g. `tests/adr-034/reads.test.cnx`. */
  readonly path: string;
  readonly source: string;
  /** What the project a server has it in is configured with. */
  readonly config: IFileConfig;
  /** What a server reports for it, or null when it transpiles. */
  readonly codes: readonly string[] | null;
  /** What the transpiler adds to its code: helpers and notes. */
  readonly forms: readonly string[];
}

export default ISampledProgram;
