import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import TrackedFiles from "../utils/TrackedFiles";

/** A repository in a temporary folder, for a check that asks git what is there. */
class ScratchRepository {
  readonly rootDir = mkdtempSync(join(tmpdir(), "scratch-repository-"));

  /** Every one of these files is tracked, unless one of them ignores it. */
  constructor(files: Readonly<Record<string, string>>) {
    this.write(files);
    this.git("init", "-q");
    this.git("add", ".");
  }

  /** Writes files that git is not told about. */
  write(files: Readonly<Record<string, string>>): void {
    for (const [file, text] of Object.entries(files)) {
      const path = join(this.rootDir, file);
      mkdirSync(dirname(path), { recursive: true });
      writeFileSync(path, text);
    }
  }

  remove(): void {
    rmSync(this.rootDir, { recursive: true, force: true });
  }

  private git(...args: string[]): void {
    execFileSync("git", args, {
      cwd: this.rootDir,
      env: TrackedFiles.gitEnvironment(),
    });
  }
}

export default ScratchRepository;
