import { describe, expect, it } from "vitest";

import CompilationNameUses from "../CompilationNameUses";
import CompilationTokens from "../CompilationTokens";
import type IFrameworkCall from "../types/IFrameworkCall";

/** A compilation that uses `setup` in a.h, `loop` in b.h, and `setup` again in c.h */
const TOKENS = CompilationTokens.of(
  ['# 1 "a.h"', "setup", '# 1 "b.h"', "loop", '# 1 "c.h"', "setup"].join("\n"),
  "unit.c",
  true,
);

/** A call of `callee` with `count` arguments */
const call = (callee: string, count = 0): IFrameworkCall => ({
  kind: "call",
  callee,
  arguments: count,
});

describe("CompilationNameUses", () => {
  it("lists each name once, by name, at the file of its first use in the text, whichever is added first", () => {
    const uses = new CompilationNameUses(TOKENS);
    uses.add(2);
    uses.add(1);
    uses.add(0);

    expect(uses.uses()).toEqual([
      { name: "loop", file: "b.h" },
      { name: "setup", file: "a.h" },
    ]);
  });

  it("adds each use another holds, keeping the first of each name", () => {
    const later = new CompilationNameUses(TOKENS);
    later.add(2);
    const uses = new CompilationNameUses(TOKENS);
    uses.add(0);
    uses.addAll(later);

    expect(uses.uses()).toEqual([{ name: "setup", file: "a.h" }]);
  });

  it("gives a call of a name it holds, not credited for the reason given, at its first use's file", () => {
    const uses = new CompilationNameUses(TOKENS);
    uses.add(2);
    uses.add(0);

    expect(uses.uncredited(call("setup", 2), "own")).toEqual({
      callee: "setup",
      arguments: 2,
      why: "own",
      file: "a.h",
    });
  });

  it("gives no reason for a call of a name it does not hold", () => {
    const uses = new CompilationNameUses(TOKENS);
    uses.add(1);

    expect(uses.uncredited(call("setup"), "unfollowed")).toBeNull();
  });
});
