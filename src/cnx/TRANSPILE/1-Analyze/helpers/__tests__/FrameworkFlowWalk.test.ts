import { describe, expect, it } from "vitest";

import FrameworkFlows from "../../../../PARSE/2-Parse/FrameworkFlows";
import type IFrameworkCall from "../../../../PARSE/2-Parse/types/IFrameworkCall";
import type TFrameworkFlow from "../../../../PARSE/2-Parse/types/TFrameworkFlow";
import FrameworkFlowWalk from "../FrameworkFlowWalk";

/** A state: the variables some way to here leaves undefined */
type TUndefined = ReadonlySet<string>;

/** `use_x` reads `x`, `set_x` defines it, `clear_x` leaves it undefined */
function call(callee: string): IFrameworkCall {
  return { kind: "call", callee, arguments: 0 };
}

const NOTHING = FrameworkFlows.NOTHING;

/** Each read `flow` makes of a variable a way to it leaves undefined, from `entry` */
function unmet(flow: TFrameworkFlow, entry: string[] = []): string[] {
  return walked(flow, entry).reported;
}

/** What `unmet` reports, whether the walk finished, and how many calls it ran */
function walked(
  flow: TFrameworkFlow,
  entry: string[] = [],
): { reported: string[]; finished: boolean; calls: number } {
  const reported = new Set<string>();
  let calls = 0;
  const finished = FrameworkFlowWalk.run<TUndefined>(flow, new Set(entry), {
    call: (made, state) => {
      calls++;
      const [verb, variable] = made.callee.split("_");
      if (verb === "use" && state.has(variable)) reported.add(variable);
      const after = new Set(state);
      if (verb === "set") after.delete(variable);
      if (verb === "clear") after.add(variable);
      return after;
    },
    join: (states) => new Set(states.flatMap((state) => [...state])),
    same: (a, b) => a.size === b.size && [...a].every((name) => b.has(name)),
  });
  return {
    reported: [...reported].sort((a, b) => a.localeCompare(b)),
    finished,
    calls,
  };
}

/** A call whose arguments are a call and another such call, `depth` deep */
function nested(depth: number): TFrameworkFlow {
  const argument =
    depth === 0
      ? call("set_x")
      : FrameworkFlows.unordered([call("set_x"), nested(depth - 1)]);
  return sequence(argument, call("use_x"));
}

function sequence(...parts: TFrameworkFlow[]): TFrameworkFlow {
  return { kind: "sequence", parts };
}

function loop(
  test: TFrameworkFlow | null,
  ...body: TFrameworkFlow[]
): TFrameworkFlow {
  return {
    kind: "loop",
    test,
    testFirst: true,
    body: sequence(...body),
    step: NOTHING,
  };
}

describe("FrameworkFlowWalk", () => {
  it("walks a body whose calls nest a few deep whole", () => {
    expect(walked(nested(4), ["x"])).toMatchObject({
      reported: [],
      finished: true,
    });
  });

  it("stops a body whose calls nest past the steps a walk may take", () => {
    const result = walked(nested(40), ["x"]);
    expect(result.finished).toBe(false);
    expect(result.calls).toBeLessThan(200_000);
  });

  it("defines along a sequence", () => {
    expect(unmet(sequence(call("set_x"), call("use_x")), ["x"])).toEqual([]);
  });

  it("reports a read one branch of a choice leaves undefined", () => {
    const flow = sequence(
      FrameworkFlows.choice([call("set_x"), NOTHING]),
      call("use_x"),
    );
    expect(unmet(flow, ["x"])).toEqual(["x"]);
  });

  it("joins no branch that ends the function", () => {
    const flow = sequence(
      FrameworkFlows.choice([{ kind: "end" }, call("set_x")]),
      call("use_x"),
    );
    expect(unmet(flow, ["x"])).toEqual([]);
  });

  it("reports a read the loop's last time round leaves undefined", () => {
    expect(unmet(loop(null, call("use_x"), call("clear_x")))).toEqual(["x"]);
  });

  it("reports nothing a loop that defines before it reads", () => {
    expect(
      unmet(loop(null, call("set_x"), call("use_x"), call("clear_x")), ["x"]),
    ).toEqual([]);
  });

  it("leaves a loop where its test may end it, before the body runs", () => {
    const flow = sequence(loop(NOTHING, call("set_x")), call("use_x"));
    expect(unmet(flow, ["x"])).toEqual(["x"]);
  });

  it("leaves a loop only after its test runs", () => {
    const flow = sequence(loop(call("set_x")), call("use_x"));
    expect(unmet(flow, ["x"])).toEqual([]);
  });

  it("leaves a loop that never ends only where it breaks", () => {
    const flow = sequence(
      loop(null, call("set_x"), { kind: "break" }),
      call("use_x"),
    );
    expect(unmet(flow, ["x"])).toEqual([]);
  });

  it("goes round again from a continue, past the rest of the body", () => {
    const flow: TFrameworkFlow = {
      kind: "loop",
      test: NOTHING,
      testFirst: true,
      body: sequence(
        FrameworkFlows.choice([{ kind: "continue" }, NOTHING]),
        call("set_x"),
      ),
      step: call("use_x"),
    };
    expect(unmet(flow, ["x"])).toEqual(["x"]);
  });

  it("reads each part of an unordered group where any other may have run", () => {
    const flow = FrameworkFlows.unordered([call("clear_x"), call("use_x")]);
    expect(unmet(flow)).toEqual(["x"]);
  });

  it("reads a part right after one the written order puts a definition between", () => {
    const flow = FrameworkFlows.unordered([
      call("use_x"),
      call("clear_x"),
      call("set_x"),
    ]);
    expect(unmet(flow)).toEqual(["x"]);
  });

  it("reads no part of an unordered group after another defines it", () => {
    const flow = FrameworkFlows.unordered([call("set_x"), call("use_x")]);
    expect(unmet(flow, ["x"])).toEqual(["x"]);
  });

  it("ends an unordered group defined only where every part that changes it defines it", () => {
    const defines = sequence(
      FrameworkFlows.unordered([call("set_x"), call("set_y")]),
      call("use_x"),
    );
    const disputes = sequence(
      FrameworkFlows.unordered([call("set_x"), call("clear_x")]),
      call("use_x"),
    );
    expect(unmet(defines, ["x"])).toEqual([]);
    expect(unmet(disputes, ["x"])).toEqual(["x"]);
  });

  it("passes a switch with no default by every case", () => {
    const flow = sequence(
      {
        kind: "switch",
        body: sequence({ kind: "case" }, call("set_x")),
        matchesNoCase: true,
      },
      call("use_x"),
    );
    expect(unmet(flow, ["x"])).toEqual(["x"]);
  });

  it("enters a switch with a default only at its cases", () => {
    const flow = sequence(
      {
        kind: "switch",
        body: sequence(
          call("use_y"),
          { kind: "case" },
          call("set_x"),
          { kind: "break" },
          { kind: "case" },
          call("set_x"),
        ),
        matchesNoCase: false,
      },
      call("use_x"),
    );
    expect(unmet(flow, ["x", "y"])).toEqual([]);
  });

  it("brings a backward goto's state to its label", () => {
    const flow = sequence(
      { kind: "label", label: "top" },
      call("use_x"),
      FrameworkFlows.choice([
        sequence(call("clear_x"), { kind: "goto", label: "top" }),
        NOTHING,
      ]),
    );
    expect(unmet(flow)).toEqual(["x"]);
  });

  it("brings a forward goto's state past what it skips", () => {
    const flow = sequence(
      { kind: "goto", label: "out" },
      call("set_x"),
      { kind: "label", label: "out" },
      call("use_x"),
    );
    expect(unmet(flow, ["x"])).toEqual(["x"]);
  });
});
