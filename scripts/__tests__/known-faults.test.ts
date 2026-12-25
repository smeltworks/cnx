/**
 * Unit tests for KnownFaults: a check gets a file for each fault, and it is
 * told which of them it passes.
 */
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname } from "node:path";
import { describe, expect, it } from "vitest";

import type ICheckReport from "../types/ICheckReport";
import CheckReport from "../validate-c/CheckReport";
import KnownFaults from "../validate-c/KnownFaults";

const FAULTS = {
  "a missing name": "int x = y;",
  "a missing value": "int f(void) { }",
};

/** Runs it with a check that fails the files whose text `isFound` picks. */
async function run(isFound: (text: string) => boolean) {
  const texts = new Map<string, string>();
  const problem = await KnownFaults.problem("cpp", FAULTS, async (path) => {
    const text = readFileSync(path, "utf-8");
    texts.set(path, text);
    const failure = { tool: "a tool", file: path, message: "wrong" };
    const report: ICheckReport = isFound(text)
      ? CheckReport.failed([failure])
      : CheckReport.CLEAN;
    return report;
  });
  return { problem, texts };
}

describe("KnownFaults", () => {
  // One can hide another: clang does not look for a missing return value in a
  // file that has an error
  it("puts each fault into a file of its own", async () => {
    const { texts } = await run(() => true);
    expect([...texts.values()]).toEqual(["int x = y;\n", "int f(void) { }\n"]);
    for (const path of texts.keys()) {
      expect(basename(path)).toMatch(/\.cpp$/);
    }
  });

  it("has no problem with a check that fails each file", async () => {
    expect((await run(() => true)).problem).toBeNull();
  });

  it.each<[string, (text: string) => boolean, string]>([
    [
      "the fault that a check passes",
      (text) => text.includes("y"),
      "a missing value",
    ],
    [
      "both when it says nothing",
      () => false,
      "a missing name, a missing value",
    ],
  ])("names %s", async (_what, isFound, named) => {
    expect((await run(isFound)).problem).toBe(
      `it passes a file with each of these faults: ${named}. So its silence about the other files says nothing`,
    );
  });

  it("leaves nothing behind", async () => {
    const { texts } = await run(() => true);
    for (const path of texts.keys()) {
      expect(existsSync(dirname(path))).toBe(false);
    }
  });
});
