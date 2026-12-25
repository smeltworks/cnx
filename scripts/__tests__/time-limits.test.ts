/**
 * Every tool that a script starts has the same time limit, and the limit is
 * decided in one place: `ToolProcess.TIME_LIMIT`. The harness, the header
 * check, the CLI tests and the C validation each had limits of their own, from
 * 5 to 30 s, and a machine that is slow or busy reached them with nothing
 * wrong.
 *
 * It is lexical: an option named `timeout` in a script that is not a test. The
 * two modules that start programs for the others are the only ones with one.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import SourceModule from "../utils/SourceModule";
import TrackedFiles from "../utils/TrackedFiles";
import SourceScan from "./SourceScan";

/** The option in a call. A parameter is declared with its type, `number`. */
const TIME_LIMIT = /[{,]\s*timeout\s*(?::(?!\s*number\b)|[,}])/g;

function scriptsWithATimeLimit(): string[] {
  return TrackedFiles.list(SourceModule.rootDir, ["scripts/*.ts"])
    .filter((path) => !/__tests__\/|\.test\.ts$/.test(path))
    .filter((path) => {
      const source = readFileSync(join(SourceModule.rootDir, path), "utf-8");
      return [...source.matchAll(TIME_LIMIT)].some(
        (match) => !SourceScan.inComment(source, match.index + 1),
      );
    });
}

describe("the time limit of a tool", () => {
  it("is set by the modules that start programs, and nowhere else", () => {
    expect(scriptsWithATimeLimit()).toEqual([
      "scripts/utils/ProcessPool.ts",
      "scripts/utils/ToolProcess.ts",
    ]);
  });

  it.each([
    'execFileSync("gcc", ["--version"], { stdio: "pipe", timeout: 5000 })',
    'execFileSync("gcc", args, {\n  encoding: "utf-8",\n  timeout: LIMIT,\n})',
    'execFile("gcc", args, { timeout }, done)',
  ])("is seen in %j", (source) => {
    expect([...source.matchAll(TIME_LIMIT)]).toHaveLength(1);
  });

  it("is not seen in the declaration of a parameter", () => {
    const source = "run(args: readonly string[], timeout: number): void;";
    expect([...source.matchAll(TIME_LIMIT)]).toEqual([]);
  });
});
