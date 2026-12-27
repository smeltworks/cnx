import type TTestMode from "../../types/TTestMode";

/** What one launch of cnx is given. */
interface ICnxLaunch {
  /** The `.cnx` file it starts at, absolute */
  readonly entry: string;
  readonly mode: TTestMode;
  readonly target: string;
  /** Where its generated files go */
  readonly folder: string;
}

export default ICnxLaunch;
