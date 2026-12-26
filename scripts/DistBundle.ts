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

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import Installation from "../src/cnx/PARSE/1-Discover/Installation";
import type IDistBundleState from "./types/IDistBundleState";
import type TDistBundleAction from "./types/TDistBundleAction";

/**
 * What decides the bundle's output but is not one of its sources, so the
 * sourcemap does not list it.
 */
const BUILD_CONFIGURATION = [
  "scripts/build.ts",
  "scripts/CliBundle.ts",
  Installation.CATALOG,
  "tsconfig.json",
];

class DistBundle {
  /**
   * What to do about the bundle.
   *
   * A forked process never builds: a harness worker, whose main process built
   * before it forked, or a vitest worker. A forked process with no bundle stops
   * at once. `CNX_SKIP_DIST_REBUILD` accepts a stale bundle, because a test
   * that sets it asserts on how the harness reports, not on transpiler output
   * (#1488). It does not accept a missing bundle, since there is nothing to
   * run. Concurrent builders are safe because `publish` replaces the files
   * atomically.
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

  /**
   * Writes the build's output files so that no reader sees a partial file.
   * Each is written beside its target under a name of its own and renamed over
   * it, and a rename within one directory is atomic. Two builds running at once
   * each publish whole files, and the last rename wins. The sourcemap goes
   * first, so a bundle never names a map that is not there yet.
   */
  static publish(
    files: ReadonlyArray<{ path: string; contents: Uint8Array }>,
  ): void {
    for (const file of DistBundle.publicationOrder(files)) {
      mkdirSync(dirname(file.path), { recursive: true });
      const temporary = `${file.path}.${process.pid}.tmp`;
      writeFileSync(temporary, file.contents);
      renameSync(temporary, file.path);
    }
  }

  /** The files in the order `publish` writes them: sourcemaps first. */
  static publicationOrder<T extends { path: string }>(
    files: ReadonlyArray<T>,
  ): T[] {
    return [...files].sort(
      (a, b) =>
        Number(b.path.endsWith(".map")) - Number(a.path.endsWith(".map")),
    );
  }

  private static entryPath(projectRoot: string): string {
    return join(projectRoot, "dist", "index.js");
  }

  /**
   * The bundle is newer than every file it was built from: the sources its
   * sourcemap lists, `package.json` among them, and BUILD_CONFIGURATION. A
   * sourcemap that is missing or unreadable, or a listed
   * source that no longer exists, makes it stale.
   */
  private static isFresh(projectRoot: string): boolean {
    const entry = DistBundle.entryPath(projectRoot);
    const inputs = DistBundle.inputsOf(entry);
    if (inputs === undefined) {
      return false;
    }
    const bundleTime = statSync(entry).mtimeMs;
    return [
      ...inputs,
      ...BUILD_CONFIGURATION.map((file) => join(projectRoot, file)),
    ].every(
      (input) => existsSync(input) && statSync(input).mtimeMs <= bundleTime,
    );
  }

  /** The absolute paths the bundle's sourcemap lists, or undefined without one. */
  private static inputsOf(entry: string): string[] | undefined {
    try {
      const map = JSON.parse(readFileSync(`${entry}.map`, "utf-8")) as {
        sources?: unknown;
      };
      if (!Array.isArray(map.sources)) {
        return undefined;
      }
      return map.sources.map((source) => join(dirname(entry), String(source)));
    } catch {
      return undefined;
    }
  }

  private static build(projectRoot: string): void {
    // `shell` on Windows, where npm is a `.cmd` shim, as scripts/build.ts does.
    const result = spawnSync("npm", ["run", "build"], {
      cwd: projectRoot,
      encoding: "utf-8",
      shell: process.platform === "win32",
    });
    if (result.status !== 0 || !existsSync(DistBundle.entryPath(projectRoot))) {
      throw new Error(
        `npm run build failed (${DistBundle.failureCause(result)}), so the harness has no transpiler to run:\n${result.stdout ?? ""}${result.stderr ?? ""}`,
      );
    }
  }

  /** Why the build process failed: it could not start, a signal, or its exit code. */
  private static failureCause(result: {
    error?: Error;
    signal: NodeJS.Signals | null;
    status: number | null;
  }): string {
    if (result.error) {
      return `could not start: ${result.error.message}`;
    }
    if (result.signal) {
      return `killed by ${result.signal}`;
    }
    return `exit ${result.status}`;
  }
}

export default DistBundle;
