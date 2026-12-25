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

/** In a launch of the CLI: `what` happens before any of its own code runs. */
const inTheCli = (what: string): string => `
if ((process.argv[1] ?? "").endsWith("index.js")) {
  ${what}
}
`;

const HANGS = inTheCli(
  "Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0);",
);
const IS_KILLED = inTheCli('process.kill(process.pid, "SIGKILL");');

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
    return HarnessRun.of(
      [folder, "--transpile-only", ...options],
      HarnessRun.preloading(module),
    );
  }

  it(
    "fails the fixture, and says that it was the time limit",
    () => {
      const { status, output } = run(FIXTURE, SHORT_LIMITS + HANGS, []);
      expect(output).toContain(
        "the transpiler did not finish: stopped at its time limit of 1800 s",
      );
      expect(status).toBe(1);
    },
    HarnessRun.TIME_LIMIT,
  );

  it(
    "fails the fixture, and says which signal ended it",
    () => {
      const { status, output } = run(FIXTURE, IS_KILLED, []);
      expect(output).toContain(
        "the transpiler did not finish: stopped by SIGKILL",
      );
      expect(status).toBe(1);
    },
    HarnessRun.TIME_LIMIT,
  );

  it(
    "changes no snapshot of an error fixture",
    () => {
      const snapshot = join(folder, "one.expected.error");
      writeFileSync(snapshot, "3:11 what it said\n");
      const { status, output } = run(ERROR_FIXTURE, IS_KILLED, ["--update"]);
      expect(readFileSync(snapshot, "utf-8")).toBe("3:11 what it said\n");
      expect(output).toContain("stopped by SIGKILL");
      expect(status).toBe(1);
    },
    HarnessRun.TIME_LIMIT,
  );
});
