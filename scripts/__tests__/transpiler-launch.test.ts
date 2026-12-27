/**
 * Scripts launch the CLI on the project's own files through `TranspilerLaunch`
 * alone, so that each of them does it without what the developer has installed.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import SourceModule from "../utils/SourceModule";
import ToolProcess from "../utils/ToolProcess";
import TrackedFiles from "../utils/TrackedFiles";
import TranspilerEnvironment from "../utils/TranspilerEnvironment";
import TranspilerLaunch from "../utils/TranspilerLaunch";
import SourceScan from "./SourceScan";

/** A call that starts Node */
const STARTS_NODE = /\(\s*(?:process\.execPath|["']node["'])\s*,/g;

const startsNode = (source: string): boolean =>
  [...source.matchAll(STARTS_NODE)].some(
    (match) => !SourceScan.inComment(source, match.index),
  );

/** A line of a shell script that names a file by which Node starts the CLI */
const NAMES_THE_CLI = /^(?!\s*#).*\b(?:bin\/cnx|dist\/index)\.js\b/m;

/** The scripts that git tracks as `pattern` and that are not tests */
function scriptsWhere(
  pattern: string,
  holds: (source: string) => boolean,
): string[] {
  return TrackedFiles.list(SourceModule.rootDir, [pattern])
    .filter((path) => !/__tests__\/|\.test\.ts$/.test(path))
    .filter((path) =>
      holds(readFileSync(join(SourceModule.rootDir, path), "utf-8")),
    );
}

describe("TranspilerLaunch", () => {
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllEnvs();
  });

  it("starts the CLI without the developer's compilers and folders", () => {
    vi.stubEnv("CNX_CROSS_COMPILER", "/of/the/developer/gcc");
    const print =
      "console.log(process.cwd(), process.argv.at(-1), Object.keys(process.env).includes('CNX_CROSS_COMPILER'))";
    const start = vi.spyOn(ToolProcess, "run");

    const run = TranspilerLaunch.run("--eval", [print, "--", "one.cnx"], "/");

    expect(run.stdout).toBe("/ one.cnx false\n");
    expect(start.mock.calls[0][2]).toEqual({
      cwd: "/",
      env: TranspilerEnvironment.variables(),
    });
  });

  it("is the one way in which a script starts it", () => {
    expect(scriptsWhere("scripts/*.ts", startsNode)).toEqual([
      // It starts the test runner
      "scripts/fresh-bundle-check.ts",
      "scripts/utils/TranspilerLaunch.ts",
    ]);
  });

  it("is the one way in which a shell script starts it", () => {
    const names = (source: string) => NAMES_THE_CLI.test(source);
    expect(scriptsWhere("scripts/*.sh", names)).toEqual([]);
  });

  it.each([
    'ToolProcess.run(process.execPath, ["dist/index.js", file]);',
    'spawnSync(\n  process.execPath,\n  ["bin/cnx.js"],\n);',
    'ToolProcess.run("node", ["bin/cnx.js", file]);',
  ])("is missed in %j", (source) => {
    expect(startsNode(source)).toBe(true);
  });

  it.each([
    "const folder = dirname(process.execPath);",
    '// ToolProcess.run(process.execPath, ["dist/index.js"])',
  ])("is not missed in %j", (source) => {
    expect(startsNode(source)).toBe(false);
  });

  it.each([
    'node bin/cnx.js "$file" --target host',
    '# as the tests run it\n    \' bin/cnx.js "$@")',
    'node "$ROOT/dist/index.js" "$file"',
  ])("is missed in the shell's %j", (source) => {
    expect(NAMES_THE_CLI.test(source)).toBe(true);
  });

  it("is not missed in a comment of the shell", () => {
    expect(NAMES_THE_CLI.test("set -e\n  # node bin/cnx.js\n")).toBe(false);
  });
});
