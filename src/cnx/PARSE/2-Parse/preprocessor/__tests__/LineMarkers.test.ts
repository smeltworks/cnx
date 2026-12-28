import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

import LineMarkers from "../LineMarkers";

describe("LineMarkers.entered (#1844)", () => {
  it("names the files a compile opened from inside the header", () => {
    const content = [
      '# 0 "lib.h"',
      '# 0 "<built-in>"',
      '# 0 "<command-line>"',
      '# 1 "lib.h"',
      '# 1 "impl.h" 1',
      "int impl;",
      '# 2 "lib.h" 2',
      "int lib;",
    ].join("\n");

    expect([...LineMarkers.entered(content, "lib.h")]).toEqual([
      resolve("impl.h"),
    ]);
  });

  it("does not count a header -imacros read before the header's first line", () => {
    const content = [
      '# 0 "lib.h"',
      '# 0 "<built-in>"',
      '# 0 "<command-line>"',
      '# 1 "./prior.h" 1',
      '# 0 "<command-line>" 2',
      '# 1 "lib.h"',
      "int lib;",
    ].join("\n");

    expect(LineMarkers.entered(content, "lib.h").size).toBe(0);
  });

  it("does not count the file that included the header, which it returns to", () => {
    const content = [
      '# 1 "/tmp/w/cnx-include.h"',
      '# 1 "lib.h" 1',
      '# 1 "impl.h" 1',
      "int impl;",
      '# 2 "lib.h" 2',
      "int lib;",
      '# 2 "/tmp/w/cnx-include.h" 2',
    ].join("\n");

    expect([...LineMarkers.entered(content, "lib.h")]).toEqual([
      resolve("impl.h"),
    ]);
  });
});

describe("LineMarkers.byFile (#1844)", () => {
  it("gives each entered file its own lines, and one with none an empty text", () => {
    const content = [
      '# 1 "lib.h"',
      "int a;",
      '# 1 "empty.h" 1',
      '# 1 "impl.h" 1',
      "int impl;",
      '# 3 "lib.h" 2',
      "int b;",
    ].join("\n");

    expect(LineMarkers.byFile(content)).toEqual(
      new Map([
        [resolve("lib.h"), "int a;\nint b;"],
        [resolve("empty.h"), ""],
        [resolve("impl.h"), "int impl;"],
      ]),
    );
  });
});

describe("LineMarkers.ownLinesInPlace (#2096)", () => {
  it("keeps each of the header's own lines on its line, and blanks what the compile dropped", () => {
    const content = [
      '# 0 "lib.h"',
      '# 0 "<built-in>"',
      '# 1 "lib.h"',
      "#define LIVE",
      '# 1 "impl.h" 1',
      "int impl;",
      '# 3 "lib.h" 2',
      "",
      '# 7 "lib.h"',
      "int live(void);",
    ].join("\n");

    expect(LineMarkers.ownLinesInPlace(content, "lib.h")).toBe(
      ["#define LIVE", "", "", "", "", "", "int live(void);"].join("\n"),
    );
  });

  it("is null for a compile that never entered the header", () => {
    expect(
      LineMarkers.ownLinesInPlace('# 1 "other.h"\nint x;', "lib.h"),
    ).toBeNull();
  });
});

describe("LineMarkers.readsOf", () => {
  const output = [
    '# 0 "main.c"',
    '# 0 "<built-in>"',
    '# 0 "<command-line>"',
    '# 1 "/usr/include/stdc-predef.h" 1 3 4',
    '# 0 "<command-line>" 2',
    '# 1 "main.c"',
    '# 1 "inc/a.h" 1',
    '# 1 "inc/b\\"q.h" 1',
    "int b;",
    '# 2 "inc/a.h" 2',
    '# 2 "main.c" 2',
    '#line 9 "elsewhere.c"',
    "int x;",
  ].join("\n");

  const reads = LineMarkers.readsOf(output, "/work");

  it("names each file read once, resolved where the run ran, unescaped", () => {
    expect(reads.files).toEqual([
      "/work/main.c",
      "/usr/include/stdc-predef.h",
      "/work/inc/a.h",
      '/work/inc/b"q.h',
      "/work/elsewhere.c",
    ]);
  });

  // `-fworking-directory` has GCC say where it ran, in a marker after the first
  it("does not count the directory a run says it ran in, nor take a file for entered from it", () => {
    const withDirectory = [
      '# 0 "main.c"',
      '# 1 "/work//"',
      '# 1 "inc/a.h" 1',
      "int a;",
      '# 2 "main.c" 2',
    ].join("\n");

    const read = LineMarkers.readsOf(withDirectory, "/work");

    expect(read.files).toEqual(["/work/main.c", "/work/inc/a.h"]);
    expect([...read.includerOf]).toEqual([["/work/inc/a.h", "/work/main.c"]]);
  });

  // A header the command forces in is entered from the command line, as the
  // one the compiler reads before all is: `-include config.h` gives this
  it("names each file entered from no file, and none a file included", () => {
    const withForced = [
      '# 0 "main.c"',
      '# 0 "<built-in>"',
      '# 0 "<command-line>"',
      '# 1 "/usr/include/stdc-predef.h" 1 3 4',
      '# 0 "<command-line>" 2',
      '# 1 "defaults/config.h" 1',
      '# 1 "defaults/more.h" 1',
      '# 2 "defaults/config.h" 2',
      '# 0 "<command-line>" 2',
      '# 1 "main.c"',
      '# 1 "inc/a.h" 1',
      '# 2 "main.c" 2',
    ].join("\n");

    const read = LineMarkers.readsOf(withForced, "/work");

    expect(read.forced).toEqual([
      "/usr/include/stdc-predef.h",
      "/work/defaults/config.h",
    ]);
    expect([...read.includerOf]).toEqual([
      ["/work/defaults/more.h", "/work/defaults/config.h"],
      ["/work/inc/a.h", "/work/main.c"],
    ]);
  });

  it("names the file each was entered from, and none for a file no marker entered", () => {
    expect([...reads.includerOf]).toEqual([
      ["/work/inc/a.h", "/work/main.c"],
      ['/work/inc/b"q.h', "/work/inc/a.h"],
    ]);
  });
});
