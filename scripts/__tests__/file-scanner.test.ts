/**
 * Unit tests for FileScanner: it finds files at any depth, and it is not
 * stopped by a file that another program removes meanwhile.
 */
import {
  mkdirSync,
  mkdtempSync,
  rmSync,
  statSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import FileScanner from "../utils/FileScanner";

vi.mock("node:fs", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs")>();
  return { ...fs, statSync: vi.fn(fs.statSync) };
});

describe("FileScanner", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-file-scanner-"));
    mkdirSync(join(dir, "deep/er"), { recursive: true });
    for (const name of ["a.test.c", "a.test.cpp", "deep/er/b.test.c"]) {
      writeFileSync(join(dir, name), "", "utf-8");
    }
  });

  afterEach(() => {
    vi.clearAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  it("finds the files with an ending at any depth, and through a linked folder", () => {
    symlinkSync(join(dir, "deep"), join(dir, "linked"));
    expect(FileScanner.findFiles(dir, ".test.c")).toEqual([
      join(dir, "a.test.c"),
      join(dir, "deep/er/b.test.c"),
      join(dir, "linked/er/b.test.c"),
    ]);
  });

  // `validate:c` writes a dump beside each C file and removes it again. A scan
  // of the same folder listed one, looked it up when it was gone, and stopped.
  it("looks up no file that it lists", () => {
    FileScanner.findFiles(dir, ".test.c");
    expect(statSync).not.toHaveBeenCalled();
  });
});
