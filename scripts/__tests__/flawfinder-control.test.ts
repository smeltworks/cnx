/**
 * Unit tests for FlawfinderControl: a flawfinder that says nothing about a
 * known flaw fails the check. A stand-in plays it.
 */
import { describe, expect, it } from "vitest";

import FlawfinderControl from "../validate-c/FlawfinderControl";
import StandIns from "./StandIns";
import StandInTools from "./StandInTools";

describe("FlawfinderControl", () => {
  it("passes a flawfinder that reports the flaw", async () => {
    const { runner, calls } = StandIns.runner(StandInTools.endOf);
    const report = await FlawfinderControl.run(runner);
    expect(report).toEqual({ failures: [], skipped: [] });
    expect(calls).toHaveLength(1);
  });

  it("fails a flawfinder that says nothing", async () => {
    const { runner } = StandIns.runner(() => null);
    const { failures } = await FlawfinderControl.run(runner);
    expect(failures).toEqual([
      {
        tool: "flawfinder",
        file: "control",
        message:
          "it passes a file with each of these faults: a call of strcpy. So its silence about the other files says nothing",
      },
    ]);
  });
});
