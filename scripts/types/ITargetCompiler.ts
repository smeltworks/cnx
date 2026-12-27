import type ITargetDescription from "../../src/cnx/types/ITargetDescription";
import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";

/** A row of the target catalog, and the GCC that compiles for it. */
interface ITargetCompiler {
  readonly row: ITargetDescription;
  readonly toolchain: IGccToolchain;
}

export default ITargetCompiler;
