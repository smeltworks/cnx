import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import ToolProcess from "../utils/ToolProcess";

/** How a script ended, and all it printed. */
interface IScriptRun {
  status: number | null;
  output: string;
}

/** Runs a script of the project to its end, for a test of that script. */
class ScriptRun {
  static readonly REPO_ROOT = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
  );

  /**
   * Throws when the script does not start, or hangs: what it printed by then
   * is no answer to a test.
   */
  static of(
    command: string,
    args: readonly string[],
    options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
  ): IScriptRun {
    const run = spawnSync(command, args, {
      cwd: ScriptRun.REPO_ROOT,
      ...options,
      encoding: "utf-8",
      // It blocks the worker, so vitest's own budget cannot end a hang.
      timeout: ToolProcess.TIME_LIMIT,
    });
    if (run.error) throw run.error;
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  }
}

export default ScriptRun;
