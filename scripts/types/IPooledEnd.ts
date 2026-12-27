import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";

/** What `ProcessPool` knows of a program that ended. */
interface IPooledEnd {
  readonly stdout: string;
  /** How it failed, or null when it exited 0 */
  readonly failure: IExecFailure | null;
}

export default IPooledEnd;
