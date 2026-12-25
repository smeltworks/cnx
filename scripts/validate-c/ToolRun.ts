import { execFileSync } from "node:child_process";

import CaughtError from "../../src/cnx/utils/CaughtError";
import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import IProcessRunner from "../types/IProcessRunner";
import IToolCommand from "../types/IToolCommand";
import IToolFailure from "../types/IToolFailure";

/**
 * How long any tool may run. A tool that is stopped fails the check, so only
 * one that hangs may reach this. The longest run, cppcheck over 1,700 files,
 * takes about a minute alone on a fast core. Slower machines need several
 * times that, and run it beside other tools at a low priority.
 */
const TIME_LIMIT_MS = 30 * 60 * 1000;

/** One run of an analysis tool, and what it fails the check with. */
class ToolRun {
  /**
   * What a tool says of its version, or null when it is not there to run.
   *
   * Only a program that is not found is missing, and its check is skipped. One
   * that is slow to start or broken is there, so that its runs fail and say
   * why. Its version is empty.
   */
  static versionOf(command: string): string | null {
    try {
      return execFileSync(command, ["--version"], {
        encoding: "utf-8",
        stdio: "pipe",
        timeout: 5000,
      }).trim();
    } catch (error: unknown) {
      return CaughtError.systemCodeOf(error) === "ENOENT" ? null : "";
    }
  }

  /** Run a tool to its end: how it failed, or null when it exited 0. */
  static run(
    runner: IProcessRunner,
    command: string,
    args: readonly string[],
  ): Promise<IExecFailure | null> {
    return runner.run(command, args, TIME_LIMIT_MS);
  }

  /**
   * All that a tool printed. Which stream it writes what it found to is its own
   * choice, and what it writes to the other can look like the whole story:
   * clang-tidy puts its errors on stdout and their number on stderr. So nothing
   * here picks a stream (#1811).
   */
  static output(end: IExecFailure): string {
    return `${end.stdout ?? ""}\n${end.stderr ?? ""}`
      .split("\n")
      .filter((line) => line.trim() !== "")
      .join("\n");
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
    return [end.message, ToolRun.output(end)].join("\n").trimEnd();
  }

  /** Run a tool that fails the check whenever it does not exit 0. */
  static async failures(
    runner: IProcessRunner,
    run: IToolCommand,
  ): Promise<IToolFailure[]> {
    const end = await ToolRun.run(runner, run.command, run.args);
    if (end === null) return [];
    const message =
      ToolRun.unfinished(end) ?? (ToolRun.output(end) || end.message);
    return [{ tool: run.tool, file: run.file, message }];
  }
}

export default ToolRun;
