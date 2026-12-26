import IExecFailure from "../../src/cnx/utils/types/IExecFailure";

/** Runs external programs. `ProcessPool` is the one a check uses. */
interface IProcessRunner {
  /** Run one program to its end: how it failed, or null when it exited 0. */
  run(
    command: string,
    args: readonly string[],
    timeout: number,
  ): Promise<IExecFailure | null>;
}

export default IProcessRunner;
