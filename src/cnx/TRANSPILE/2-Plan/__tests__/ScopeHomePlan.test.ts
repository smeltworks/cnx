/**
 * #2275 (ADR-016): what a scope's home includes for the blocks of a later
 * part, spelled from where the home's C is written.
 */

import { describe, it, expect } from "vitest";
import ScopeHomePlan from "../ScopeHomePlan";
import type IAnalysis from "../../1-Analyze/types/IAnalysis";
import type IFileIncludes from "../../../PARSE/1-Discover/types/IFileIncludes";
import type IScopeHomeFacts from "../../types/IScopeHomeFacts";

const includes = (over: Partial<IFileIncludes> = {}): IFileIncludes => ({
  includeRewrites: new Map(),
  resolutions: new Map(),
  cnxAlternatives: new Map(),
  kinds: new Map(),
  quotedIncludeDirectory: "/out/lib",
  generatedHeaderDirectory: "/out/lib",
  headerIncludeDirectives: new Map(),
  writerRelativeIncludes: new Map(),
  userIncludes: [],
  cHeaderIncludes: [],
  cHeaderSpecs: [],
  cHeaderPaths: new Set<string>(),
  ...over,
});

/** `lib/brake.cnx` declares a later part of `Winch`, whose home is `drum.cnx` */
const facts = (over: Partial<IScopeHomeFacts> = {}): IScopeHomeFacts => ({
  homes: new Map([["Winch", "/src/drum.cnx"]]),
  lastBlocks: new Set([2]),
  sourceDirectories: new Map([["/src/drum.cnx", "/out"]]),
  ownSourceDirectory: "/out/lib",
  laterPartHeaders: [],
  ownHeader: null,
  reachPosition: 3,
  ...over,
});

describe("ScopeHomePlan (2.2 Plan)", () => {
  it("carries 1.4's homes and the file's place in 1.1's order", () => {
    const plan = ScopeHomePlan.of(facts(), includes(), [], []);

    expect(plan.homes).toEqual(new Map([["Winch", "/src/drum.cnx"]]));
    expect(plan.reachPosition).toBe(3);
  });

  it("carries the last block of each scope the file holds whole, and the headers of the later parts", () => {
    const plan = ScopeHomePlan.of(
      facts({
        lastBlocks: new Set([1, 4]),
        laterPartHeaders: ['#include "cable.h"'],
      }),
      includes(),
      [],
      [],
    );

    expect([...plan.lastBlocks]).toEqual([1, 4]);
    expect(plan.laterPartHeaders).toEqual(['#include "cable.h"']);
  });

  it("plans nothing for a file that declares no later part", () => {
    const plan = ScopeHomePlan.of(
      facts({ homes: new Map(), sourceDirectories: new Map() }),
      includes(),
      ['#include "rope.cnx"'],
      ['#include "rope.h"'],
    );

    expect(plan.includes.size).toBe(0);
  });

  it("spells an include 1.1 wrote relative to the file again from the home's directory", () => {
    const plan = ScopeHomePlan.of(
      facts(),
      includes({
        resolutions: new Map([['#include "rope.cnx"', "/src/lib/rope.cnx"]]),
        writerRelativeIncludes: new Map([
          ["/src/lib/rope.cnx", "/out/lib/rope.h"],
        ]),
      }),
      ['#include "rope.cnx"'],
      ['#include "rope.h"'],
    );

    expect(plan.includes.get("/src/drum.cnx")).toEqual([
      '#include "lib/rope.h"',
    ]);
  });

  it("keeps the file's own line when the home's C is written beside the file's", () => {
    const plan = ScopeHomePlan.of(
      facts({ ownSourceDirectory: "/out" }),
      includes({
        resolutions: new Map([['#include "rope.cnx"', "/src/rope.cnx"]]),
        writerRelativeIncludes: new Map([["/src/rope.cnx", "/out/rope.h"]]),
      }),
      ['#include "rope.cnx"'],
      ['#include "rope.h"'],
    );

    expect(plan.includes.get("/src/drum.cnx")).toEqual(['#include "rope.h"']);
  });

  it.each([
    ["a system header", "#include <string.h>", new Map()],
    [
      "an include 1.1 could not resolve",
      '#include "missing.h"',
      new Map([['#include "missing.h"', null]]),
    ],
    [
      "an include that is valid from anywhere",
      '#include "board.h"',
      new Map([['#include "board.h"', "/vendor/board.h"]]),
    ],
  ])("keeps the file's own line for %s", (_what, line, resolutions) => {
    const plan = ScopeHomePlan.of(
      facts(),
      includes({ resolutions }),
      [line],
      [line],
    );

    expect(plan.includes.get("/src/drum.cnx")).toEqual([line]);
  });

  it("keeps a line that is no include directive as the file wrote it", () => {
    const plan = ScopeHomePlan.of(
      facts(),
      includes(),
      ["#include"],
      ["#include"],
    );

    expect(plan.includes.get("/src/drum.cnx")).toEqual(["#include"]);
  });

  it("adds the file's own header after its includes, spelled from the home's directory", () => {
    const plan = ScopeHomePlan.of(
      facts({ ownHeader: "/out/lib/brake.h" }),
      includes(),
      ["#include <string.h>"],
      ["#include <string.h>"],
    );

    expect(plan.includes.get("/src/drum.cnx")).toEqual([
      "#include <string.h>",
      '#include "lib/brake.h"',
    ]);
  });

  it("spells the includes for each home from that home's directory", () => {
    const plan = ScopeHomePlan.of(
      facts({
        homes: new Map([
          ["Winch", "/src/drum.cnx"],
          ["Crane", "/src/deep/mast.cnx"],
        ]),
        sourceDirectories: new Map([
          ["/src/drum.cnx", "/out"],
          ["/src/deep/mast.cnx", "/out/deep"],
        ]),
        ownHeader: "/out/lib/brake.h",
      }),
      includes(),
      [],
      [],
    );

    expect(plan.includes.get("/src/drum.cnx")).toEqual([
      '#include "lib/brake.h"',
    ]);
    expect(plan.includes.get("/src/deep/mast.cnx")).toEqual([
      '#include "../lib/brake.h"',
    ]);
  });

  describe("a file's place in the order the run reaches its files", () => {
    const analysis = {
      discovery: { reachOrder: ["/src/drum.cnx", "/src/lib/brake.cnx"] },
    } as unknown as IAnalysis;

    it("is its place in 1.1's order, each file after the files it includes", () => {
      expect(ScopeHomePlan.reachPositionOf("/src/drum.cnx", analysis)).toBe(0);
      expect(
        ScopeHomePlan.reachPositionOf("/src/lib/brake.cnx", analysis),
      ).toBe(1);
    });

    it("follows every listed file for one the order does not list", () => {
      expect(ScopeHomePlan.reachPositionOf("/src/other.cnx", analysis)).toBe(2);
    });
  });
});
