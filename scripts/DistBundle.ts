/**
 * The transpiler bundle the integration harness runs (#2563).
 *
 * The harness transpiles every fixture through `node dist/index.js`. It used to
 * rebuild only a bundle that existed and was stale, and to run every call
 * through `npx tsx src/cli/index.ts` when there was no bundle at all. That path
 * said nothing and was about 8x slower per call under the suite's own load (21
 * seconds against 2.5 on 24 cores), so a full run from a fresh checkout took
 * more than an hour instead of minutes. There is now one way to run the
 * transpiler. A missing bundle is built like a stale one, and a build that fails
 * stops the run.
 */

import { existsSync, readdirSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import type IDistBundleState from "./types/IDistBundleState";
import type TDistBundleAction from "./types/TDistBundleAction";

class DistBundle {
  /**
   * What to do about the bundle.
   *
   * A forked process never builds: a harness worker, whose main process built
   * before it forked, or a vitest worker. Workers that each built would rewrite
   * the file under one another. A forked process with no bundle stops at once.
   * `CNX_SKIP_DIST_REBUILD` accepts a stale bundle, because rebuilding could
   * rewrite it under a concurrent `npm test` (#1488). It does not accept a
   * missing bundle: then there is no file to rewrite, and the only other
   * choice is to stop.
   */
  static decide(state: IDistBundleState): TDistBundleAction {
    if (state.isWorker) {
      return state.exists ? "use" : "missing";
    }
    if (!state.exists) {
      return "build";
    }
    if (state.fresh || state.skipRebuild) {
      return "use";
    }
    return "build";
  }

  /**
   * Makes sure `projectRoot/dist/index.js` exists, building it when `decide`
   * says to, and returns its path. Throws when the bundle cannot be had. It
   * never falls back to a slower way of running the transpiler.
   */
  static ensure(projectRoot: string, isWorker: boolean): string {
    const entry = DistBundle.entryPath(projectRoot);
    const exists = existsSync(entry);
    const action = DistBundle.decide({
      exists,
      fresh: exists && DistBundle.isFresh(projectRoot),
      isWorker,
      skipRebuild: Boolean(process.env.CNX_SKIP_DIST_REBUILD),
    });

    if (action === "missing") {
      throw new Error(
        `${entry} does not exist, and a forked process does not build it. Run \`npm run build\`. scripts/test.ts builds it before it forks its workers.`,
      );
    }
    if (action === "build") {
      console.warn(
        exists
          ? "dist/index.js is stale. Building it..."
          : "dist/index.js does not exist. Building it...",
      );
      DistBundle.build(projectRoot);
    }
    return entry;
  }

  private static entryPath(projectRoot: string): string {
    return join(projectRoot, "dist", "index.js");
  }

  /** The bundle is newer than every `.ts` file under `src/`. */
  private static isFresh(projectRoot: string): boolean {
    const bundleTime = statSync(DistBundle.entryPath(projectRoot)).mtimeMs;
    return !DistBundle.hasSourceNewerThan(join(projectRoot, "src"), bundleTime);
  }

  private static hasSourceNewerThan(dir: string, time: number): boolean {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name === "node_modules" || entry.name === ".git") {
        continue;
      }
      const fullPath = join(dir, entry.name);
      if (entry.isDirectory()) {
        if (DistBundle.hasSourceNewerThan(fullPath, time)) {
          return true;
        }
      } else if (
        entry.name.endsWith(".ts") &&
        statSync(fullPath).mtimeMs > time
      ) {
        return true;
      }
    }
    return false;
  }

  private static build(projectRoot: string): void {
    const result = spawnSync("npm", ["run", "build"], {
      cwd: projectRoot,
      encoding: "utf-8",
    });
    if (result.status !== 0 || !existsSync(DistBundle.entryPath(projectRoot))) {
      throw new Error(
        `npm run build failed (exit ${result.status}), so the harness has no transpiler to run:\n${result.stdout ?? ""}${result.stderr ?? ""}`,
      );
    }
  }
}

export default DistBundle;
