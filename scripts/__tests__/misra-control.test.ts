/**
 * Unit tests for MisraControl: a cppcheck whose addon or dump does not show a
 * known violation fails the check. A stand-in plays cppcheck.
 */
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname } from "node:path";
import { describe, expect, it } from "vitest";

import type IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import MisraControl from "../validate-c/MisraControl";
import StandIns from "./StandIns";

/** The dump of `static int *p = {0};`, as cppcheck 2.13 writes it. */
const POINTER = ["p", "=", "{", "0", "}"].map((text, index) =>
  [
    `<token str="${text}" file="probe.c" linenr="1" column="${index + 1}"`,
    text === "p" ? ' variable="v1"' : "",
    text === "0" ? ' isInt="true"' : "",
    "/>",
  ].join(""),
);
const DUMP = [
  '<dump cfg="">',
  ...POINTER,
  '<var id="v1" isPointer="true" isArray="false"/>',
  "</dump>",
].join("\n");

const REPORT =
  "probe.c:2:5: style: misra violation (use --rule-texts=<file>) [misra-c2012-8.4]\n";

/** Runs it with a cppcheck that writes `dump` and prints `report`. */
async function run(dump: string, report: string, how: Partial<IExecFailure>) {
  const { runner, calls } = StandIns.runner((args) => {
    const file = args.at(-1)!;
    expect(readFileSync(file, "utf-8")).toContain("static int *p = {0};");
    writeFileSync(`${file}.dump`, dump, "utf-8");
    return StandIns.end({ status: 1, stderr: report, ...how });
  });
  const failures = await MisraControl.run(runner, (file) => ["-DX", file]);
  return { calls, failures };
}

describe("MisraControl", () => {
  it("passes a cppcheck that shows both violations", async () => {
    const { calls, failures } = await run(DUMP, REPORT, {});
    expect(failures).toEqual([]);
    expect(calls).toEqual([
      ["cppcheck", "-DX", expect.stringMatching(/probe\.c$/)],
    ]);
  });

  // #1057: without `--enable=style` it printed nothing, and every file passed
  it("fails when the addon reports nothing", async () => {
    const { failures } = await run(DUMP, "", {});
    expect(failures).toEqual([
      {
        tool: "MISRA",
        file: "control",
        message: expect.stringContaining("Rule 8.4"),
      },
    ]);
  });

  it("fails when the dump reads otherwise", async () => {
    const other = DUMP.replace("isPointer", "pointer");
    const { failures } = await run(other, REPORT, {});
    expect(failures).toEqual([
      {
        tool: "MISRA",
        file: "control",
        message: expect.stringContaining("Rule 11.9"),
      },
    ]);
  });

  it("fails when cppcheck does not run", async () => {
    const { failures } = await run(DUMP, "", { status: 139 });
    expect(failures).toMatchObject([{ message: "how it ended" }]);
  });

  it("leaves nothing behind", async () => {
    const { calls } = await run(DUMP, REPORT, {});
    expect(existsSync(dirname(calls[0]!.at(-1)!))).toBe(false);
  });
});
