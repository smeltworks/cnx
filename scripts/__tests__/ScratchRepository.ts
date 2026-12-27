import { execFileSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";

import TrackedFiles from "../utils/TrackedFiles";

/** A repository in a temporary folder, for a check that asks git what is there. */
class ScratchRepository {
  /**
   * The rest of a Prettier plugin for .cnx files, behind its `print`, which gets
   * the whole text as `node.text`.
   */
  static readonly PLUGIN_EXPORTS = `
export const languages = [
  { name: "cnx", parsers: ["cnx"], extensions: [".cnx"] },
];
export const parsers = {
  cnx: {
    astFormat: "cnx",
    parse: (text) => ({ text }),
    locStart: () => 0,
    locEnd: ({ text }) => text.length,
  },
};
export const printers = { cnx: { print } };
`;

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
