/**
 * The files git tracks, read once in one way (#2580).
 *
 * Nine sites each spelled their own `git ls-files`, and one of them raised
 * `maxBuffer` while eight kept Node's 1 MiB default. The repository's listing
 * reached 1,048,347 bytes, so the first pull request to add a kilobyte of paths
 * failed six guards with `spawnSync git ENOBUFS`, none of them about its change.
 * Reading through here makes the buffer one decision.
 */
import { execFileSync } from "node:child_process";

class TrackedFiles {
  /**
   * 64 MiB, the limit the other repository-wide reads in `scripts/` use: sixty
   * times today's listing, where the default had no headroom left.
   */
  private static readonly MAX_BUFFER = 64 * 1024 * 1024;

  /**
   * The tracked paths under `rootDir`, relative to it, narrowed by
   * `patterns` when any are given (`git ls-files -- <patterns>`).
   * NUL-separated, so a path that contains a newline stays one path.
   */
  static list(rootDir: string, patterns: readonly string[] = []): string[] {
    return execFileSync("git", ["ls-files", "-z", "--", ...patterns], {
      cwd: rootDir,
      encoding: "utf8",
      env: TrackedFiles.gitEnvironment(),
      maxBuffer: TrackedFiles.MAX_BUFFER,
    })
      .split("\0")
      .filter((path) => path !== "");
  }

  /**
   * This process's environment without git's `GIT_*` variables, so the
   * directory a git command runs in decides which repository it reads.
   *
   * A git hook exports `GIT_DIR` (and may export `GIT_INDEX_FILE`), and every
   * git command a hook starts obeys it over its working directory. Under the
   * pre-push hook, a listing of another directory silently listed this
   * repository instead -- and the scratch repository this module's test
   * builds was written into this repository's index and config.
   */
  static gitEnvironment(): NodeJS.ProcessEnv {
    return Object.fromEntries(
      Object.entries(process.env).filter(([name]) => !name.startsWith("GIT_")),
    );
  }
}

export default TrackedFiles;
