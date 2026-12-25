import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

/** How one run of the harness ended, and all it printed. */
interface IHarnessRun {
  status: number | null;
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
   * @param args - The harness's own arguments. A test path may be absolute, so
   *   a test can run fixtures it wrote into a folder of its own.
   * @param environment - Variables to set beside the inherited ones; a name
   *   set to `undefined` is taken away
   */
  static of(
    args: readonly string[],
    environment: NodeJS.ProcessEnv = {},
  ): IHarnessRun {
    const run = spawnSync(
      process.execPath,
      [
        "--import",
        "tsx",
        join(HarnessRun.REPO_ROOT, "scripts/test.ts"),
        ...args,
      ],
      {
        cwd: HarnessRun.REPO_ROOT,
        encoding: "utf-8",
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
    return { status: run.status, output: `${run.stdout}${run.stderr}` };
  }
}

export default HarnessRun;
