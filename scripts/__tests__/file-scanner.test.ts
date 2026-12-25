/**
 * The walk every tree-scanning check shares. Checks run side by side in the
 * gate, and the transpiler's cache drops files while another check scans.
 */

import {
  chmodSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import FileScanner from "../utils/FileScanner";

describe("FileScanner", () => {
  let dir: string;
  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-file-scanner-"));
    mkdirSync(join(dir, "inner"));
    writeFileSync(join(dir, "inner", "a.h"), "");
    writeFileSync(join(dir, "inner", "a.c"), "");
  });
  afterEach(() => {
    chmodSync(join(dir, "inner"), 0o755);
    rmSync(dir, { recursive: true, force: true });
  });

  it("follows a link to a directory", () => {
    symlinkSync(join(dir, "inner"), join(dir, "link"));
    expect(FileScanner.findFiles(dir, ".h").sort()).toEqual([
      join(dir, "inner", "a.h"),
      join(dir, "link", "a.h"),
    ]);
  });

  it("does not stat the files it lists, which may be gone by then", () => {
    // A directory that can be read but not entered: listing works and a stat
    // of anything in it fails, as it does for a file deleted in between.
    chmodSync(join(dir, "inner"), 0o444);
    expect(FileScanner.findFiles(dir, ".h")).toEqual([
      join(dir, "inner", "a.h"),
    ]);
  });
});
