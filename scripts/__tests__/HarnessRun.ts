import { join } from "node:path";
import { pathToFileURL } from "node:url";

import ScriptRun from "./ScriptRun";

/** Runs the real integration harness, `scripts/test.ts`, as `npm test` does. */
class HarnessRun {
  static readonly REPO_ROOT = ScriptRun.REPO_ROOT;

  /**
   * Runs the harness to its end, and throws when it does not end by itself.
   *
   * @param args - The harness's own arguments. A test path may be absolute, so
   *   a test can run fixtures it wrote into a folder of its own.
   * @param environment - Variables to set beside the inherited ones; a name
   *   set to `undefined` is taken away
   */
  static of(
    args: readonly string[],
    environment: NodeJS.ProcessEnv = {},
  ): ReturnType<typeof ScriptRun.of> {
    return ScriptRun.of(
      process.execPath,
      [
        "--import",
        "tsx",
        join(HarnessRun.REPO_ROOT, "scripts/test.ts"),
        ...args,
      ],
      {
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
