import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

import ToolProcess from "../utils/ToolProcess";

/** How a script ended, and all it printed. */
interface IScriptRun {
  status: number;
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
   * Throws when the script does not end by itself: what it printed by then is
   * no answer to a test, and no test may take that for the failure it expects.
   */
  static of(
    command: string,
    args: readonly string[],
    options: { cwd?: string; env?: NodeJS.ProcessEnv } = {},
  ): IScriptRun {
    const run = ToolProcess.run(command, args, {
      cwd: ScriptRun.REPO_ROOT,
      ...options,
    });
    const output = `${run.stdout}${run.stderr}`;
    if (run.status === null) {
      throw new Error(`${command} ${args.join(" ")}: ${run.end}\n${output}`);
    }
    return { status: run.status, output };
  }
}

export default ScriptRun;
