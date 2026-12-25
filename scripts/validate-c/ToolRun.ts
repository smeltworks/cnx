import { execFileSync } from "node:child_process";

import CaughtError from "../../src/cnx/utils/CaughtError";
import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import IProcessRunner from "../types/IProcessRunner";
import IToolCommand from "../types/IToolCommand";
import IToolFailure from "../types/IToolFailure";
import ToolProcess from "../utils/ToolProcess";

/** One run of an analysis tool, and what it fails the check with. */
class ToolRun {
  /**
   * Whether a tool is there to run. Only a program that is not found is
   * missing, and its check is skipped. One that is slow to start or broken is
   * there, so that its runs fail and say why.
   */
  static isInstalled(command: string): boolean {
    try {
      execFileSync(command, ["--version"], {
        stdio: "pipe",
        timeout: ToolProcess.TIME_LIMIT,
      });
      return true;
    } catch (error: unknown) {
      return CaughtError.systemCodeOf(error) !== "ENOENT";
    }
  }

  /** Run a tool to its end: how it failed, or null when it exited 0. */
  static run(
    runner: IProcessRunner,
    command: string,
    args: readonly string[],
  ): Promise<IExecFailure | null> {
    return runner.run(command, args, ToolProcess.TIME_LIMIT);
  }

  /**
   * What to report of a tool that did not do its work, or null when it did.
   *
   * cppcheck, clang-tidy and flawfinder exit 0 with nothing to report and 1
   * with findings. Any other end is a crash, the time limit, or a program that
   * did not start. The tool then left files unchecked, so output without a
   * finding in it is no clean result, and the run fails with what it printed.
   */
  static unfinished(end: IExecFailure): string | null {
    if (end.status === 1) return null;
    return [end.message, end.stderr || end.stdout || ""].join("\n").trimEnd();
  }

  /**
   * Run a tool, and decide what it fails with.
   *
   * @param findings - what to report of a run that exited 1, or null when
   *   nothing it found fails the check
   */
  static async failures(
    runner: IProcessRunner,
    run: IToolCommand,
    findings: (end: IExecFailure) => string | null,
  ): Promise<IToolFailure[]> {
    const end = await ToolRun.run(runner, run.command, run.args);
    if (end === null) return [];
    const message = ToolRun.unfinished(end) ?? findings(end);
    return message === null
      ? []
      : [{ tool: run.tool, file: run.file, message }];
  }
}

export default ToolRun;
