import { join } from "node:path";

import type IToolResult from "../types/IToolResult";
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
}

export default TranspilerLaunch;
