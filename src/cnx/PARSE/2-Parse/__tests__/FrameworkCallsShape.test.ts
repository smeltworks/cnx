import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import FrameworkCallScan from "../FrameworkCallScan";
import FrameworkCallsShape from "../FrameworkCallsShape";

/** What a file's reading gives: every kind of flow */
const READ = FrameworkCallScan.of(
  CompilationTokens.of(
    [
      '# 1 "run.c"',
      "void run(int k) {",
      "  setup(1);",
      "  while (k) { if (k) break; else continue; loop(); }",
      "  for (;;) { setup(0); }",
      "  do { loop(); } while (k);",
      "  switch (k) { case 1: setup(); break; default: loop(); }",
      "  setup(0) + loop(0);",
      "  goto done;",
      "done:",
      "  return;",
      "}",
    ].join("\n"),
    "run.c",
    true,
  ),
  (name) => name === "setup" || name === "loop",
  true,
);

/** What a file's reading gives of the calls that credit none of the program's functions, and of names it does not follow */
const UNCREDITED = FrameworkCallScan.of(
  CompilationTokens.of(
    [
      '# 1 "run.c"',
      "void run(void (*setup)(void)) { setup(); loop(); }",
      "void other(void) { hook(loop); loop(); setup(); }",
    ].join("\n"),
    "run.c",
    true,
  ),
  (name) => name === "setup" || name === "loop",
  true,
);

describe("FrameworkCallsShape.holdsCalls", () => {
  it("holds what a file's reading gives, read back from the cache's JSON", () => {
    const kinds = new Set(JSON.stringify(READ).match(/"kind":"\w+"/g));

    expect(kinds.size).toBeGreaterThanOrEqual(10);
    expect(
      FrameworkCallsShape.holdsCalls(JSON.parse(JSON.stringify(READ))),
    ).toBe(true);
  });

  it("holds what a file's reading gives of calls not credited and names not followed, read back from the cache's JSON", () => {
    expect(UNCREDITED.unfollowed).toHaveLength(1);
    expect(UNCREDITED.callers.map((caller) => caller.uncredited)).toEqual([
      [{ callee: "setup", arguments: 0, why: "local", file: "run.c" }],
      [{ callee: "loop", arguments: 0, why: "unfollowed", file: "run.c" }],
    ]);
    expect(
      FrameworkCallsShape.holdsCalls(JSON.parse(JSON.stringify(UNCREDITED))),
    ).toBe(true);
  });

  it("holds a reading that defines one of the names", () => {
    expect(
      FrameworkCallsShape.holdsCalls({
        callers: [],
        unfollowed: [],
        defined: ["loop"],
      }),
    ).toBe(true);
  });

  it("does not hold what is no record of calls", () => {
    expect(FrameworkCallsShape.holdsCalls(null)).toBe(false);
    expect(FrameworkCallsShape.holdsCalls([])).toBe(false);
  });

  // Each a cache entry written wrong, which must read as a miss
  it.each([
    ["no callers", { unfollowed: [], defined: [] }],
    [
      "an unfollowed name with no file, as a reading before files were kept",
      { callers: [], unfollowed: ["setup"], defined: [] },
    ],
    [
      "an unfollowed use whose file is no string",
      { callers: [], unfollowed: [{ name: "setup", file: 1 }], defined: [] },
    ],
    ["no defined names", { callers: [], unfollowed: [] }],
    [
      "a defined name that is no string",
      { callers: [], unfollowed: [], defined: [1] },
    ],
    [
      "a caller with no body",
      {
        callers: [{ file: "a.c", name: "a", uncredited: [] }],
        unfollowed: [],
        defined: [],
      },
    ],
    [
      "a caller with no calls it does not credit",
      {
        callers: [{ file: "a.c", name: "a", body: { kind: "end" } }],
        unfollowed: [],
        defined: [],
      },
    ],
    [
      "a call not credited for no reason cnx gives",
      {
        callers: [
          {
            file: "a.c",
            name: "a",
            body: { kind: "end" },
            uncredited: [
              { callee: "setup", arguments: 0, why: "other", file: "a.c" },
            ],
          },
        ],
        unfollowed: [],
        defined: [],
      },
    ],
    [
      "a call not credited with no count of its arguments",
      {
        callers: [
          {
            file: "a.c",
            name: "a",
            body: { kind: "end" },
            uncredited: [{ callee: "setup", why: "own", file: "a.c" }],
          },
        ],
        unfollowed: [],
        defined: [],
      },
    ],
    [
      "a call not credited with no file",
      {
        callers: [
          {
            file: "a.c",
            name: "a",
            body: { kind: "end" },
            uncredited: [{ callee: "setup", arguments: 0, why: "local" }],
          },
        ],
        unfollowed: [],
        defined: [],
      },
    ],
    ["a flow of no kind", { kind: "jump" }],
    ["a call with no callee", { kind: "call", arguments: 0 }],
    ["a group whose part is wrong", { kind: "sequence", parts: [{}] }],
    [
      "a loop with no step",
      { kind: "loop", test: null, testFirst: true, body: { kind: "end" } },
    ],
    ["a switch with no body", { kind: "switch", matchesNoCase: true }],
    ["a label with no name", { kind: "label" }],
  ])("does not hold %s", (_, value) => {
    const calls =
      "kind" in value
        ? {
            callers: [{ file: "a.c", name: "a", body: value, uncredited: [] }],
            unfollowed: [],
            defined: [],
          }
        : value;

    expect(FrameworkCallsShape.holdsCalls(calls)).toBe(false);
  });
});
