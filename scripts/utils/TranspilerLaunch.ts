import { join } from "node:path";

import type IPooledEnd from "../types/IPooledEnd";
import type IToolResult from "../types/IToolResult";
import type ProcessPool from "./ProcessPool";
import SourceModule from "./SourceModule";
import ToolProcess from "./ToolProcess";
import TranspilerEnvironment from "./TranspilerEnvironment";

/** Launches the CLI on the project's own files, for every script that does. */
class TranspilerLaunch {
  /** What a user starts as `cnx`. It starts the bundle in `dist/`. */
  static readonly COMMAND = join(SourceModule.rootDir, "bin", "cnx.js");

  /**
   * @param entry - the file of the CLI that Node starts: `COMMAND`, or the
   *   bundle itself
   */
  static run(entry: string, args: readonly string[], cwd: string): IToolResult {
    return ToolProcess.run(process.execPath, [entry, ...args], {
      cwd,
      env: TranspilerEnvironment.variables(),
    });
  }

  /**
   * `COMMAND` as one of the processes of `pool`, for a process that starts
   * many. The pool is made with the working folder and with the transpiler's
   * environment (`TranspilerEnvironment.variables`): a pool's process has
   * what its pool was given. It has the time limit of every tool.
   */
  static pooled(
    pool: ProcessPool,
    args: readonly string[],
  ): Promise<IPooledEnd> {
    return pool.end(
      process.execPath,
      [TranspilerLaunch.COMMAND, ...args],
      ToolProcess.TIME_LIMIT,
    );
  }
}

export default TranspilerLaunch;
