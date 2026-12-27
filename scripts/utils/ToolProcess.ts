import { spawnSync } from "node:child_process";

import CaughtError from "../../src/cnx/utils/CaughtError";
import type IProcessEnd from "../types/IProcessEnd";
import type IToolOptions from "../types/IToolOptions";
import type IToolResult from "../types/IToolResult";
import ProcessEnd from "./ProcessEnd";

/** Starts a tool and waits for its end. `ProcessPool` runs many at a time. */
class ToolProcess {
  /**
   * How long a tool that is started here may run, in milliseconds. One that is
   * stopped fails its check, so only a tool that hangs may reach this, and a
   * machine that is slow or busy must not. The longest run, cppcheck over 1,700
   * files, takes about a minute alone on a fast core. Slower machines need
   * several times that, and run it beside other tools at a low priority.
   */
  static readonly TIME_LIMIT = 30 * 60 * 1000;

  /**
   * How much a tool may print, in bytes. Node keeps 1 MiB unless it is told
   * otherwise, and stops a tool that prints more. A listing of the project's
   * files is longer than that (#2580), and so are the errors of a compiler that
   * finds hundreds in one file, and what cppcheck's MISRA addon finds in a
   * target's C library headers.
   */
  static readonly OUTPUT_LIMIT = 64 * 1024 * 1024;

  /**
   * How much of what a tool said is quoted as the reason of its end, in
   * characters. A tool may say as much as the limit above, and the reason
   * becomes the result of a fixture and a line on the console.
   */
  static readonly QUOTE_LIMIT = 16 * 1024;

  static run(
    command: string,
    args: readonly string[],
    options: IToolOptions = {},
  ): IToolResult {
    const run = spawnSync(command, [...args], {
      ...options,
      encoding: "utf-8",
      timeout: ToolProcess.TIME_LIMIT,
      maxBuffer: ToolProcess.OUTPUT_LIMIT,
    });
    const code = CaughtError.systemCodeOf(run.error);
    return {
      // A tool that was stopped may still exit with a status of its own
      status: run.error === undefined ? run.status : null,
      signal: run.signal,
      end: ProcessEnd.describe(ToolProcess.limitReached(code) ?? run),
      isMissing: code === "ENOENT",
      stdout: run.stdout ?? "",
      stderr: run.stderr ?? "",
    };
  }

  /** The limit of the two above that stopped a tool, if one did */
  private static limitReached(code: string | null): IProcessEnd | null {
    if (code === "ETIMEDOUT") return { timeLimit: ToolProcess.TIME_LIMIT };
    if (code === "ENOBUFS") return { outputLimit: ToolProcess.OUTPUT_LIMIT };
    return null;
  }

  /** What a tool prints when it does its work. Throws when it does not. */
  static outputOf(
    command: string,
    args: readonly string[],
    options: IToolOptions = {},
  ): string {
    const run = ToolProcess.run(command, args, options);
    if (run.status !== 0) {
      throw new Error(
        `${[command, ...args].join(" ")}: ${ToolProcess.reasonOf(run)}`,
      );
    }
    return run.stdout;
  }

  /**
   * The exit status of a tool that ended by itself. Throws for one that did
   * not: a caller that expects a failure must not take that for it.
   *
   * @param name - what the message calls the tool
   */
  static statusOf(name: string, run: IToolResult): number {
    if (run.status === null) {
      throw new Error(`${name} did not finish: ${ToolProcess.reasonOf(run)}`);
    }
    return run.status;
  }

  /**
   * Why a tool gave no good result: how it ended, and what it said of it, or
   * the end of that when it said a lot
   */
  static reasonOf(run: IToolResult): string {
    const said = run.stderr.trimEnd();
    const quoted =
      said.length > ToolProcess.QUOTE_LIMIT
        ? `[...]${said.slice(-ToolProcess.QUOTE_LIMIT)}`
        : said;
    return `${run.end}\n${quoted}`.trimEnd();
  }
}

export default ToolProcess;
