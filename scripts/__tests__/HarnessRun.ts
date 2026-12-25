import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

import ToolProcess from "../utils/ToolProcess";

/**
 * How long each test and each hook may take, in milliseconds, in a file that
 * imports this one. A run of a few seconds becomes minutes on a slow or busy
 * machine. It is synchronous, so vitest looks at the limit only when the run
 * has ended: a short one fails a run that went well. One that hangs is stopped
 * by `ToolProcess`.
 */
const TIME_LIMIT = 300_000;
vi.setConfig({ testTimeout: TIME_LIMIT, hookTimeout: TIME_LIMIT });

/** How one run of the harness ended, and all it printed. */
interface IHarnessRun {
  status: number;
  output: string;
}

/** Runs the real integration harness, `scripts/test.ts`, as `npm test` does. */
class HarnessRun {
  static readonly REPO_ROOT = join(
    dirname(fileURLToPath(import.meta.url)),
    "..",
    "..",
  );

  /**
   * Runs the harness to its end, and throws when it does not end by itself: no
   * test may take that for the failure that it expects.
   *
   * @param args - The harness's own arguments. A test path may be absolute, so
   *   a test can run fixtures it wrote into a folder of its own.
   * @param environment - Variables to set beside the inherited ones; a name
   *   set to `undefined` is taken away
   */
  static of(
    args: readonly string[],
    environment: NodeJS.ProcessEnv = {},
  ): IHarnessRun {
    const run = ToolProcess.run(
      process.execPath,
      [
        "--import",
        "tsx",
        join(HarnessRun.REPO_ROOT, "scripts/test.ts"),
        ...args,
      ],
      {
        cwd: HarnessRun.REPO_ROOT,
        env: {
          ...process.env,
          // One of them alone: with both set, Node prints a warning about it
          FORCE_COLOR: "0",
          NO_COLOR: undefined,
          // `npm run unit` must not build the project as a side effect: that
          // could rewrite `dist/index.js` under a concurrent `npm test`. What
          // these tests hold is how the harness runs and reports, so a stale
          // bundle is immaterial.
          CNX_SKIP_DIST_REBUILD: "1",
          ...environment,
        },
      },
    );
    const output = `${run.stdout}${run.stderr}`;
    if (run.status === null) {
      throw new Error(`The harness ${run.end}\n${output}`);
    }
    return { status: run.status, output };
  }

  /**
   * The variable that makes Node load `module` before the code of every
   * process of a run: the harness, its workers and each launch of the CLI. So
   * a test can make one of them fail in a way the harness knows nothing about.
   */
  static preloading(module: string): NodeJS.ProcessEnv {
    return { NODE_OPTIONS: `--import ${pathToFileURL(module).href}` };
  }
}

export default HarnessRun;
