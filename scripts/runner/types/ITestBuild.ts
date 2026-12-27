import type IGccToolchain from "../../../src/cnx/utils/types/IGccToolchain";
import type TTestMode from "../../types/TTestMode";

/** One of the programs that all tests are built into: a language and a target. */
interface ITestBuild {
  readonly mode: TTestMode;
  readonly target: string;
  readonly toolchain: IGccToolchain;
  /** Where its generated files and its objects go */
  readonly folder: string;
}

export default ITestBuild;
