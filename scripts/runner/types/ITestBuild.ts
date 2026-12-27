import type IGccToolchain from "../../../src/cnx/utils/types/IGccToolchain";
import type ICnxLaunch from "./ICnxLaunch";

/** The program of all tests for one language and one target. */
interface ITestBuild extends ICnxLaunch {
  /** What compiles it */
  readonly toolchain: IGccToolchain;
}

export default ITestBuild;
