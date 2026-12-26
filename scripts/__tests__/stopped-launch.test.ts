/**
 * The real harness when a launch of the CLI does not end by itself. Such a
 * launch says nothing about the fixture. It used to read as a failed
 * transpile with no message at all, and `--update` took its empty output for
 * the diagnostics of an error fixture.
 *
 * What goes wrong comes from a module that Node loads before the harness's own
 * code. Nothing in the harness knows about it.
 */

import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import HarnessRun from "./HarnessRun";

/**
 * In a launch of the CLI whose arguments have the word `argument`: `what`
 * happens before any of its own code runs.
 */
const inTheCli = (what: string, argument = "--include"): string => `
if (
  (process.argv[1] ?? "").endsWith("index.js") &&
  process.argv.includes("${argument}")
) {
  ${what}
}
`;

const HANGS = inTheCli(
  "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);",
);
const KILL = 'process.kill(process.pid, "SIGKILL");';
const IS_KILLED = inTheCli(KILL);
/** The host's launches go well, and each one for another target is killed */
const CROSS_IS_KILLED =
  inTheCli(KILL, "cortex-m7") + inTheCli(KILL, "atmega328p");

/** In the harness: whatever time limit it gives a program, 1 s comes true. */
const SHORT_LIMITS = `
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
const spawnSync = childProcess.spawnSync;
childProcess.spawnSync = (command, args, options) =>
  spawnSync(command, args, { ...options, timeout: options.timeout && 1000 });
syncBuiltinESMExports();
`;

const FIXTURE = `// test-c-only
u32 main() {
    return 0;
}
`;

const ERROR_FIXTURE = `// test-error
u32 main() {
    return missing;
}
`;

describe("a launch of the CLI that does not end by itself", () => {
  let folder: string;

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "cnx-stopped-launch-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  function run(source: string, preload: string, options: string[]) {
    writeFileSync(join(folder, "one.test.cnx"), source);
    const module = join(folder, "preload.mjs");
    writeFileSync(module, preload);
    return HarnessRun.of([folder, ...options], HarnessRun.preloading(module));
  }

  it("fails the fixture, and says that it was the time limit", () => {
    const { status, output } = run(FIXTURE, SHORT_LIMITS + HANGS, [
      "--transpile-only",
    ]);
    expect(output).toContain(
      "the transpiler did not finish: stopped at its time limit of 1800 s",
    );
    expect(status).toBe(1);
  });

  it("fails the fixture, and says which signal ended it", () => {
    const { status, output } = run(FIXTURE, IS_KILLED, ["--transpile-only"]);
    expect(output).toContain(
      "the transpiler did not finish: stopped by SIGKILL",
    );
    expect(status).toBe(1);
  });

  it("changes no snapshot of an error fixture", () => {
    const snapshot = join(folder, "one.expected.error");
    writeFileSync(snapshot, "3:11 what it said\n");
    const { status, output } = run(ERROR_FIXTURE, IS_KILLED, [
      "--transpile-only",
      "--update",
    ]);
    expect(readFileSync(snapshot, "utf-8")).toBe("3:11 what it said\n");
    expect(output).toContain("stopped by SIGKILL");
    expect(status).toBe(1);
  });

  it.each([
    { name: "an ordinary fixture", marker: "" },
    // The marker expects a failure of the target, and this is none
    {
      name: "a fixture that may fail there",
      marker: "// test-target-xfail: cortex-m7 atmega328p #1\n",
    },
  ])("for another target fails that cell alone, of $name", ({ marker }) => {
    const { status, output } = run(marker + FIXTURE, CROSS_IS_KILLED, [
      "--update",
    ]);
    expect(output).toContain("host 1 compiled");
    expect(output).toContain(
      "transpile for cortex-m7 did not finish: stopped by SIGKILL",
    );
    expect(output).toContain(
      "atmega328p c: transpile for atmega328p did not finish: stopped by SIGKILL",
    );
    expect(status).toBe(1);
  });

  it("for another target changes no snapshot of an error fixture", () => {
    const snapshot = join(folder, "one.expected.error");
    writeFileSync(snapshot, "3:11 what it said\n");
    const { status, output } = run(ERROR_FIXTURE, CROSS_IS_KILLED, [
      "--update",
    ]);
    expect(readFileSync(snapshot, "utf-8")).toBe("3:11 what it said\n");
    expect(output).toContain(
      "transpile for cortex-m7 did not finish: stopped by SIGKILL",
    );
    expect(status).toBe(1);
  });
});
