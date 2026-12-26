/**
 * #2580: the tracked-file listing outgrew Node's 1 MiB `maxBuffer` default
 * and six guards failed with ENOBUFS. The listing here is built past that
 * size in a scratch repository's index, so it fails if the buffer goes back
 * to the default.
 *
 * It also runs the way a git hook runs it: with `GIT_DIR` exported. The first
 * version of this test did not, and under the pre-push hook its scratch
 * `git init` and `update-index` wrote 6000 entries into this repository's
 * index and `core.bare = true` into its config. `GIT_DIR` names a second
 * scratch repository here, never this one, so a regression lands there.
 */
import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

import TrackedFiles from "../utils/TrackedFiles";

const repoRoot = join(__dirname, "..", "..");

/** 6000 paths of 200 bytes each: 1.2 MB, past the 1,048,576-byte default. */
const PATH_COUNT = 6000;
const pathAt = (index: number): string =>
  `big/${String(index).padStart(5, "0")}-${"x".repeat(189)}.txt`;

/** A git command in `directory`, deciding its repository by that alone. */
const gitIn = (directory: string, args: string[], input?: string): string =>
  execFileSync("git", args, {
    cwd: directory,
    encoding: "utf8",
    env: TrackedFiles.gitEnvironment(),
    input,
  });

describe("TrackedFiles (#2580)", () => {
  let scratch = "";
  let hookRepository = "";
  const exportedGitDir = process.env.GIT_DIR;

  beforeAll(() => {
    scratch = mkdtempSync(join(tmpdir(), "tracked-files-"));
    hookRepository = mkdtempSync(join(tmpdir(), "tracked-files-hook-"));
    gitIn(hookRepository, ["init", "-q"]);
    // What a git hook exports, naming a repository other than `scratch`
    process.env.GIT_DIR = join(hookRepository, ".git");

    gitIn(scratch, ["init", "-q"]);
    const empty = gitIn(scratch, ["hash-object", "-w", "--stdin"], "").trim();
    const entries = Array.from(
      { length: PATH_COUNT },
      (_, index) => `100644 ${empty}\t${pathAt(index)}\n`,
    ).join("");
    // Index entries only: what `git ls-files` lists, with no files on disk
    gitIn(scratch, ["update-index", "--index-info"], entries);
  });

  afterAll(() => {
    if (exportedGitDir === undefined) {
      delete process.env.GIT_DIR;
    } else {
      process.env.GIT_DIR = exportedGitDir;
    }
    rmSync(scratch, { recursive: true, force: true });
    rmSync(hookRepository, { recursive: true, force: true });
  });

  it("reads a listing larger than 1 MiB whole", () => {
    const listed = TrackedFiles.list(scratch);

    expect(listed.join("\n").length).toBeGreaterThan(1024 * 1024);
    expect(listed).toHaveLength(PATH_COUNT);
    expect(listed[0]).toBe(pathAt(0));
    expect(listed.at(-1)).toBe(pathAt(PATH_COUNT - 1));
  });

  it("leaves the repository a hook's GIT_DIR names untouched", () => {
    expect(gitIn(hookRepository, ["ls-files"])).toBe("");
    expect(gitIn(hookRepository, ["config", "core.bare"]).trim()).toBe("false");
  });

  it("narrows to the patterns it is given", () => {
    const listed = TrackedFiles.list(repoRoot, ["scripts/utils/*.ts"]);

    expect(listed).toContain("scripts/utils/Repo.ts");
    expect(listed.every((path) => path.startsWith("scripts/utils/"))).toBe(
      true,
    );
  });

  it("lists every tracked file when given no pattern (control)", () => {
    const listed = TrackedFiles.list(repoRoot);

    expect(listed).toContain("package.json");
    expect(listed).toContain("scripts/utils/Repo.ts");
    expect(listed.some((path) => path.startsWith("node_modules/"))).toBe(false);
  });
});
