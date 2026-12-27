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
  /** Where its generated files and its objects go */
  readonly folder: string;
}

export default IProgram;
