import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

import HarnessRun from "./HarnessRun";

/**
 * The harness accepts at most ONE test path.
 *
 * It used to take the first non-flag argument with `args.find(...)` and drop
 * every later one in silence, so `npm test -- dirA dirB` ran only dirA and
 * printed its result as the whole answer. Green then meant "the first path
 * passed", which is indistinguishable from "both passed" and is the more
 * reassuring of the two readings -- the shape CLAUDE.md keeps naming, where
 * nothing fails and nobody is prompted to look.
 *
 * Refusing the invocation rather than supporting several paths: running
 * multiple paths is a new capability with its own surface, and no caller in
 * the repo passes more than one. This removes a wrong answer; it adds nothing.
 *
 * Found while working #1508, by hitting it -- two directories were passed to
 * regenerate snapshots and only the first was regenerated, which then showed
 * up as an unexplained gate failure.
 */
function runHarness(args: string[]) {
  return HarnessRun.of([...args, "--transpile-only"]);
}

const ONE = "tests/include/adr-010-matrix-direct";
const TWO = "tests/bugs/issue-1508-transitive-link";

describe("test harness path arity (#1508 follow-up)", () => {
  it("refuses two paths instead of silently running the first", () => {
    const run = runHarness([ONE, TWO]);
    expect(run.status).toBe(1);
    expect(run.output).toContain("expected at most one test path");
  });

  // Negative controls. Each is a case that must stay SILENT -- without them a
  // rule that rejected every invocation would pass the assertion above.
  it("accepts one path", () => {
    const run = runHarness([ONE]);
    expect(run.status).toBe(0);
  });

  // The no-path invocation -- what CI runs -- is deliberately NOT asserted
  // here: it walks the whole corpus and would put minutes into `npm run unit`
  // to re-prove what the `Integration Tests` job proves on every push. Named
  // rather than quietly omitted, so the gap is a decision and not an oversight.

  it("does not count the number after --jobs as a second path", () => {
    // The sharpest control: `4` is a non-flag argument sitting right beside a
    // real path, so an arity check that forgot the --jobs exclusion would
    // reject this valid invocation and only this one.
    const run = runHarness(["--jobs", "4", ONE]);
    expect(run.status).toBe(0);
    expect(run.output).not.toContain("expected at most one test path");
  });
});

/**
 * One fixture has one name in a run: the path that the CLI gives when it says
 * which files it wrote. A path that was typed in another way made the fixture's
 * own output that of an unknown helper, and the run failed.
 */
describe("an absolute path to one fixture", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-test-path-"));
    writeFileSync(
      join(folder, "one.test.cnx"),
      "// test-c-only\nu32 main() {\n    return 0;\n}\n",
    );
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  it.each([
    { way: "in the shortest way", between: "/" },
    { way: "with a doubled slash", between: "//" },
    { way: "by way of another folder", between: "/../FOLDER/" },
  ])("may be typed $way", ({ between }) => {
    const path = `${folder}${between}one.test.cnx`;
    const run = runHarness([
      path.replace("FOLDER", basename(folder)),
      "--update",
    ]);
    expect(run.output).toMatch(/Passed:\s+1\n/);
    expect(run.status).toBe(0);
  });
});

/**
 * A run that tested nothing is not a pass. A folder without fixtures used to
 * end with status 0, so a mistyped folder read like one that is fine.
 */
describe("a test path with no fixture in it", () => {
  it.each([
    { path: "docs/decisions", extra: [] },
    { path: "docs/decisions", extra: ["--quiet"] },
    { path: "docs/decisions", extra: ["--update"] },
    { path: "docs/no-such-folder", extra: [] },
  ])("fails a run on $path with $extra, and is named", ({ path, extra }) => {
    const run = runHarness([path, ...extra]);
    expect(run.status).toBe(1);
    expect(run.output).toMatch(new RegExp(`^Error: .*${path}`, "m"));
  });
});
