import { describe, expect, it } from "vitest";

import FrameworkFlows from "../FrameworkFlows";
import type IFrameworkCall from "../types/IFrameworkCall";
import type IFrameworkUncreditedCall from "../types/IFrameworkUncreditedCall";
import type TFrameworkFlow from "../types/TFrameworkFlow";

/** A call of `callee` with no arguments */
const call = (callee: string): IFrameworkCall => ({
  kind: "call",
  callee,
  arguments: 0,
});

/** `callee`'s call, not credited since its compilation uses the name otherwise */
const unfollowed = (callee: string): IFrameworkUncreditedCall => ({
  callee,
  arguments: 0,
  why: "unfollowed",
  file: "unit.c",
});

describe("FrameworkFlows.split", () => {
  const flow: TFrameworkFlow = FrameworkFlows.sequence([
    call("a"),
    FrameworkFlows.choice([call("b"), call("c")]),
    {
      kind: "loop",
      test: call("d"),
      testFirst: true,
      body: call("e"),
      step: call("f"),
    },
    {
      kind: "loop",
      test: null,
      testFirst: true,
      body: call("g"),
      step: FrameworkFlows.NOTHING,
    },
    { kind: "switch", body: call("h"), matchesNoCase: true },
    { kind: "label", label: "done" },
  ]);
  const taken = new Set(["b", "d", "f", "g", "h"]);
  const split = FrameworkFlows.split(flow, (made) =>
    taken.has(made.callee) ? unfollowed(made.callee) : null,
  );

  it("takes each call it is told credits nothing out of every kind of flow", () => {
    expect(split.credited).toEqual(
      FrameworkFlows.sequence([
        call("a"),
        FrameworkFlows.choice([FrameworkFlows.NOTHING, call("c")]),
        {
          kind: "loop",
          test: FrameworkFlows.NOTHING,
          testFirst: true,
          body: call("e"),
          step: FrameworkFlows.NOTHING,
        },
        {
          kind: "loop",
          test: null,
          testFirst: true,
          body: FrameworkFlows.NOTHING,
          step: FrameworkFlows.NOTHING,
        },
        { kind: "switch", body: FrameworkFlows.NOTHING, matchesNoCase: true },
        { kind: "label", label: "done" },
      ]),
    );
  });

  it("says why of each call it takes out, in the order the flow lists them", () => {
    expect(split.uncredited).toEqual(["b", "d", "f", "g", "h"].map(unfollowed));
  });

  it("keeps the flow whole when no call credits nothing", () => {
    expect(FrameworkFlows.split(flow, () => null)).toEqual({
      credited: flow,
      uncredited: [],
    });
  });
});
