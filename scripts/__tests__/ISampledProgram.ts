import type IFileConfig from "../../src/cli/types/IFileConfig";

/**
 * A fixture, read for `CorpusSample` to choose from. It is beside the tests, as
 * `npx knip` fails on a file in `scripts/types/` that only tests import.
 */
interface ISampledProgram {
  /** Path from the repository root, e.g. `tests/adr-034/reads.test.cnx`. */
  readonly path: string;
  readonly source: string;
  /** What the project a server has it in is configured with. */
  readonly config: IFileConfig;
  /** What a server reports for it, or null when it transpiles. */
  readonly codes: readonly string[] | null;
  /** Every code its fixture asserts. A server may report one in another file. */
  readonly asserted: readonly string[];
  /** Which of `CorpusSample`'s forms its code has and its source has not. */
  readonly forms: readonly string[];
}

export default ISampledProgram;
