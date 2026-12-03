/**
 * #2580: the tracked-file listing outgrew Node's 1 MiB `maxBuffer` default
 * and six guards failed with ENOBUFS. The listing here is built past that
 * size in a scratch repository's index, so it fails if the buffer goes back
 * to the default.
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

describe("TrackedFiles (#2580)", () => {
  let scratch = "";

  beforeAll(() => {
    scratch = mkdtempSync(join(tmpdir(), "tracked-files-"));
    const git = (args: string[], input?: string): string =>
      execFileSync("git", args, { cwd: scratch, encoding: "utf8", input });
    git(["init", "-q"]);
    const empty = git(["hash-object", "-w", "--stdin"], "").trim();
    const entries = Array.from(
      { length: PATH_COUNT },
      (_, index) => `100644 ${empty}\t${pathAt(index)}\n`,
    ).join("");
    // Index entries only: what `git ls-files` lists, with no files on disk
    git(["update-index", "--index-info"], entries);
  });

  afterAll(() => {
    rmSync(scratch, { recursive: true, force: true });
  });

  it("reads a listing larger than 1 MiB whole", () => {
    const listed = TrackedFiles.list(scratch);

    expect(listed.join("\n").length).toBeGreaterThan(1024 * 1024);
    expect(listed).toHaveLength(PATH_COUNT);
    expect(listed[0]).toBe(pathAt(0));
    expect(listed.at(-1)).toBe(pathAt(PATH_COUNT - 1));
  });

  it("narrows to the pathspecs it is given", () => {
    const listed = TrackedFiles.list(repoRoot, ["scripts/utils/*.ts"]);

    expect(listed).toContain("scripts/utils/Repo.ts");
    expect(listed.every((path) => path.startsWith("scripts/utils/"))).toBe(
      true,
    );
  });

  it("lists every tracked file when given no pathspec (control)", () => {
    const listed = TrackedFiles.list(repoRoot);

    expect(listed).toContain("package.json");
    expect(listed).toContain("scripts/utils/Repo.ts");
    expect(listed.some((path) => path.startsWith("node_modules/"))).toBe(false);
  });
});
