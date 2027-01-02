import { describe, expect, it } from "vitest";

import DatabaseEntryError from "../DatabaseEntryError";

describe("DatabaseEntryError.fileOf", () => {
  const database = "/proj/build/compile_commands.json";

  it.each([
    ["a file below the database's directory", "/proj/build/src/a.c", "src/a.c"],
    // #2861: `..gen` is a directory there, not a step out of it
    [
      "a file in a directory named with two leading dots",
      "/proj/build/..gen/a.c",
      "..gen/a.c",
    ],
    [
      "a file outside the database's directory",
      "/proj/src/a.c",
      "/proj/src/a.c",
    ],
  ])("%s", (_name, file, spelled) => {
    expect(DatabaseEntryError.fileOf(database, file)).toBe(spelled);
  });

  it("spells the file whole when the run has no database", () => {
    expect(DatabaseEntryError.fileOf(null, "/proj/src/a.c")).toBe(
      "/proj/src/a.c",
    );
  });
});
