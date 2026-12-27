/**
 * The transpiler bundle that the tests run (#2563).
 *
 * A launch of cnx runs `dist/index.js`. With no bundle it runs the sources
 * through `tsx` and says nothing. That was about 8x slower per call under the
 * load of a run that launched cnx once for every test (21 seconds against 2.5
 * on 24 cores). So a missing bundle is built like a stale one, and a build
 * that fails stops the run.
 */

import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import Installation from "../src/cnx/PARSE/1-Discover/Installation";
import type IDistBundleState from "./types/IDistBundleState";
import type TDistBundleAction from "./types/TDistBundleAction";
import ToolProcess from "./utils/ToolProcess";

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
   * `CNX_SKIP_DIST_REBUILD` accepts a stale bundle, for a run that is about
   * something else than what the transpiler writes (#1488). It does not accept
   * a missing bundle, since there is nothing to run. Concurrent builders are
   * safe because `publish` replaces the files atomically.
   */
  static decide(state: IDistBundleState): TDistBundleAction {
    if (!state.exists) {
      return "build";
    }
    return state.fresh || state.skipRebuild ? "use" : "build";
  }

  /**
   * Makes sure `projectRoot/dist/index.js` exists, building it when `decide`
   * says to, and returns its path. Throws when the bundle cannot be had. It
   * never falls back to a slower way of running the transpiler.
   */
  static ensure(projectRoot: string): string {
    const entry = DistBundle.entryPath(projectRoot);
    const exists = existsSync(entry);
    const action = DistBundle.decide({
      exists,
      fresh: exists && DistBundle.isFresh(projectRoot),
      skipRebuild: Boolean(process.env.CNX_SKIP_DIST_REBUILD),
    });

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
    const result = ToolProcess.run("npm", ["run", "build"], {
      cwd: projectRoot,
      shell: process.platform === "win32",
    });
    if (result.status !== 0 || !existsSync(DistBundle.entryPath(projectRoot))) {
      throw new Error(
        `npm run build failed (${result.end}), so there is no transpiler to run:\n${result.stdout}${result.stderr}`,
      );
    }
  }
}

export default DistBundle;
