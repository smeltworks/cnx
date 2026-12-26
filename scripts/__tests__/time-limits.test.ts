/**
 * A script has one time limit for the tools that it starts, decided in one
 * place: `ToolProcess.TIME_LIMIT`. The harness, the header check, the CLI tests
 * and the C validation each had limits of their own, from 5 to 30 s, and a
 * machine that is slow or busy reached them with nothing wrong.
 *
 * Both checks are lexical, over the scripts that are not tests: who sets an
 * option named `timeout`, and who starts programs without `ToolProcess` and
 * `ProcessPool`. A tool that is started past those two has no limit.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import SourceModule from "../utils/SourceModule";
import TrackedFiles from "../utils/TrackedFiles";
import SourceScan from "./SourceScan";

/** The option in a call. A parameter is declared with its type, `number`. */
const TIME_LIMIT = /[{,]\s*timeout\s*(?::(?!\s*number\b)|[,}])/g;

/** Node's module for starting programs, and what an `import` takes from it */
const STARTS =
  /(?:\bimport\s+(?<names>[^;"']*?)\s+from\s+)?["'](?:node:)?child_process["']/g;

/** The path and the text of each script that is not a test */
function scripts(): { path: string; source: string }[] {
  return TrackedFiles.list(SourceModule.rootDir, ["scripts/*"])
    .filter((path) => /\.(?:ts|mjs|js|sh)$/.test(path))
    .filter((path) => !/__tests__\/|\.test\.ts$/.test(path))
    .map((path) => ({
      path,
      source: readFileSync(join(SourceModule.rootDir, path), "utf-8"),
    }));
}

function scriptsWithATimeLimit(): string[] {
  return scripts()
    .filter(({ source }) =>
      [...source.matchAll(TIME_LIMIT)].some(
        (match) => !SourceScan.inComment(source, match.index + 1),
      ),
    )
    .map(({ path }) => path);
}

/** By what `source` starts programs itself, as its imports name it */
function startsIn(source: string): string[] {
  return [...source.matchAll(STARTS)]
    .filter((match) => !SourceScan.inComment(source, match.index))
    .flatMap((match) =>
      (match.groups?.names ?? "all of it").replaceAll(/[{}]/g, "").split(","),
    )
    .map((name) => name.trim())
    .filter((name) => name !== "" && !name.startsWith("type "));
}

describe("the time limit of a tool", () => {
  it("is set by the modules that start programs, and nowhere else", () => {
    expect(scriptsWithATimeLimit()).toEqual([
      "scripts/utils/ProcessPool.ts",
      "scripts/utils/ToolProcess.ts",
    ]);
  });

  // A new line here is a tool that may hang for ever. Start it with
  // `ToolProcess` instead.
  it("is on every tool but these, which scripts start themselves", () => {
    const starts = scripts()
      .map(({ path, source }) => [path, startsIn(source).join(", ")])
      .filter(([, names]) => names !== "");
    expect(Object.fromEntries(starts)).toEqual({
      // These two have the limit
      "scripts/utils/ProcessPool.ts": "execFile",
      "scripts/utils/ToolProcess.ts": "spawnSync",
      // The workers, which live as long as the run
      "scripts/test.ts": "fork",
      "scripts/build.ts": "spawnSync",
      "scripts/diagnostic-manifest-compare.ts": "execFileSync",
      "scripts/gh-pagination/GhPagination.ts": "execFileSync",
      "scripts/measure-header-parse-errors.ts": "execFileSync",
      "scripts/misra-guards.ts": "execFileSync",
      "scripts/release-milestones.ts": "execFileSync",
      "scripts/static-analysis.sh": "spawnSync",
      "scripts/throw-citations.ts": "execFileSync",
      "scripts/unused-code.ts": "execFileSync",
      "scripts/utils/Depcruise.ts": "execFileSync",
      "scripts/utils/ProjectBoard.ts": "execFileSync",
      "scripts/validate-c/CppcheckInstall.ts": "execFileSync",
    });
  });

  it.each([
    ['import { spawnSync } from "node:child_process";', "spawnSync"],
    ["import { spawnSync } from 'child_process';", "spawnSync"],
    [
      'import {\n  type ChildProcess,\n  fork,\n  exec as run,\n} from "node:child_process";',
      "fork, exec as run",
    ],
    ['import processes from "node:child_process";', "processes"],
    ['import * as processes from "node:child_process";', "* as processes"],
    ['const { exec } = await import("node:child_process");', "all of it"],
    ['const { exec } = require("child_process");', "all of it"],
    ['import type { ChildProcess } from "node:child_process";', ""],
    ['// import { exec } from "node:child_process";', ""],
  ])("sees what %j takes to start programs", (source, names) => {
    expect(startsIn(source).join(", ")).toBe(names);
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
