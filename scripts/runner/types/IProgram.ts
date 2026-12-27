import type TTestMode from "../../types/TTestMode";
import type ITest from "./ITest";

/** The tests that one launch of cnx transpiles, for one language and target. */
interface IProgram {
  /** Says which one it is, and names its folder */
  readonly name: string;
  /** The `.cnx` file that cnx starts at, absolute */
  readonly entry: string;
  readonly mode: TTestMode;
  readonly target: string;
  readonly tests: readonly ITest[];
  /** Its own folder, for all that is made from it */
  readonly folder: string;
  /**
   * Where cnx writes. A generated file is below `folder` where its `.cnx` is
   * below the repository, so the one says where the other is.
   */
  readonly output: string;
}

export default IProgram;
