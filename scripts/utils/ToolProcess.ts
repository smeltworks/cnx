import { spawnSync } from "node:child_process";

import CaughtError from "../../src/cnx/utils/CaughtError";
import type IToolOptions from "../types/IToolOptions";
import type IToolResult from "../types/IToolResult";
import ProcessEnd from "./ProcessEnd";

/** Starts a tool and waits for its end. `ProcessPool` runs many at a time. */
class ToolProcess {
  /**
   * How long any tool that a script starts may run, in milliseconds. A tool
   * that is stopped fails its check, so only one that hangs may reach this,
   * and a machine that is slow or busy must not. The longest run, cppcheck
   * over 1,700 files, takes about a minute alone on a fast core. Slower
   * machines need several times that, and run it beside other tools at a low
   * priority.
   */
  static readonly TIME_LIMIT = 30 * 60 * 1000;

  static run(
    command: string,
    args: readonly string[],
    options: IToolOptions = {},
  ): IToolResult {
    const run = spawnSync(command, [...args], {
      ...options,
      encoding: "utf-8",
      timeout: ToolProcess.TIME_LIMIT,
    });
    const code = CaughtError.systemCodeOf(run.error);
    return {
      // A tool that was stopped may still exit with a status of its own
      status: run.error === undefined ? run.status : null,
      signal: run.signal,
      end: ProcessEnd.describe(
        code === "ETIMEDOUT" ? { timeLimit: ToolProcess.TIME_LIMIT } : run,
      ),
      isMissing: code === "ENOENT",
      stdout: run.stdout ?? "",
      stderr: run.stderr ?? "",
    };
  }

  /** What a tool prints when it does its work. Throws when it does not. */
  static outputOf(command: string, args: readonly string[]): string {
    const run = ToolProcess.run(command, args);
    if (run.status !== 0) {
      throw new Error(
        `${[command, ...args].join(" ")}: ${run.end}\n${run.stderr}`.trimEnd(),
      );
    }
    return run.stdout;
  }
}

export default ToolProcess;
