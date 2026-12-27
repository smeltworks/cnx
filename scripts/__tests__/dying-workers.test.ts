/**
 * The real harness when its worker processes die, as they do on a machine that
 * runs out of memory. Its workers used not to be replaced: when the last one
 * was gone nothing kept Node alive, so the run ended with status 0 and no
 * summary, and 83 of 85 fixtures had never run.
 *
 * What goes wrong comes from a module that Node loads before the harness's own
 * code. Nothing in the harness knows about it.
 */

import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import HarnessRun from "./HarnessRun";

const FIXTURE = `// test-c-only
u32 main() {
    return 0;
}
`;

/**
 * In a worker: it ends itself when it is handed a fixture, until as many have
 * done so as `deaths` says. Each death claims a file that only one can create.
 */
const endsItself = (deaths: number): string => `
import { closeSync, openSync } from "node:fs";
const dies = () => {
  for (let death = 1; death <= ${deaths}; death++) {
    try {
      closeSync(openSync("FOLDER/death-" + death, "wx"));
      return true;
    } catch {
      // Another worker had this one
    }
  }
  return false;
};
if ((process.argv[1] ?? "").endsWith("test-worker.ts")) {
  process.on("message", (message) => {
    if (message.type === "test" && dies()) process.kill(process.pid, "SIGKILL");
  });
}
`;

/** In a worker: it ends before it has read the harness's own code. */
const DOES_NOT_START = `
import { writeSync } from "node:fs";
if ((process.argv[1] ?? "").endsWith("test-worker.ts")) {
  writeSync(2, "what the worker says of itself\\n");
  process.exit(3);
}
`;

/**
 * The harness ends when both of its workers have begun a launch, and each
 * launch goes on until the harness has ended, or for two minutes at most.
 */
const ENDS_BEFORE_ITS_WORKERS = `
import { existsSync, writeFileSync } from "node:fs";
const script = process.argv[1] ?? "";
const wait = (milliseconds) =>
  Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, milliseconds);
if (script.endsWith("index.js")) {
  writeFileSync("FOLDER/launch-" + /fixture-(\\d)/.exec(process.argv[2])[1], "");
  for (let waits = 0; waits < 12000 && !existsSync("FOLDER/ended"); waits++) {
    wait(10);
  }
  wait(200);
}
if (script.endsWith("scripts/test.ts")) {
  process.on("exit", () => writeFileSync("FOLDER/ended", ""));
  setInterval(() => {
    if ([1, 2].every((launch) => existsSync("FOLDER/launch-" + launch))) {
      process.exit(1);
    }
  }, 10);
}
`;

/** In the harness: no worker it starts keeps it waiting. */
const NOTHING_TO_WAIT_FOR = `
import childProcess from "node:child_process";
import { syncBuiltinESMExports } from "node:module";
const fork = childProcess.fork;
childProcess.fork = (...how) => {
  const worker = fork(...how);
  worker.unref();
  worker.channel.unref();
  return worker;
};
syncBuiltinESMExports();
`;

interface IRun {
  status: number | null;
  output: string;
  failed: string[];
  withoutResult: string[];
}

/** Runs `count` fixtures in a folder of their own, two at a time. */
function runWith(count: number, preload: string): IRun {
  const folder = mkdtempSync(join(tmpdir(), "cnx-dying-workers-"));
  try {
    for (let index = 1; index <= count; index++) {
      writeFileSync(join(folder, `fixture-${index}.test.cnx`), FIXTURE);
    }
    const module = join(folder, "preload.mjs");
    writeFileSync(module, preload.replaceAll("FOLDER", folder));
    const { status, output } = HarnessRun.of(
      [folder, "--transpile-only", "--update", "--jobs", "2"],
      HarnessRun.preloading(module),
    );
    const named = (label: string): string[] =>
      output
        .split("\n")
        .filter((line) => line.startsWith(`${label} `))
        .map((line) => line.slice(line.lastIndexOf("/") + 1));
    return {
      status,
      output,
      failed: named("FAIL"),
      withoutResult: named("NO RESULT"),
    };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

const fixtures = (count: number): string[] =>
  Array.from({ length: count }, (_, index) => `fixture-${index + 1}.test.cnx`);

const lastLine = (run: IRun): string | undefined =>
  run.output.trimEnd().split("\n").at(-1);

describe("a run whose workers all die", () => {
  let run: IRun;

  beforeAll(() => {
    run = runWith(8, endsItself(8));
  });

  it("fails", () => {
    expect(run.status).toBe(1);
  });

  it("accounts for every fixture: a result, or its name among those without one", () => {
    const named = [...run.failed, ...run.withoutResult];
    expect(named.sort((a, b) => a.localeCompare(b))).toEqual(fixtures(8));
    expect(run.failed).not.toEqual([]);
    expect(run.withoutResult).not.toEqual([]);
  });

  it("says how the workers ended", () => {
    expect(run.output).toContain("stopped by SIGKILL");
  });

  it("says last how many fixtures have no result, where the gate shows it", () => {
    expect(lastLine(run)).toBe(
      `${run.withoutResult.length} of 8 fixtures have no result, so this run has failed.`,
    );
  });
});

describe("a run that loses as many workers as it has places", () => {
  it("replaces them, and fails only the fixtures that they had", () => {
    const run = runWith(6, endsItself(2));

    expect(run.output).toMatch(/Passed:\s+4\n/);
    expect(run.failed).toHaveLength(2);
    expect(run.withoutResult).toEqual([]);
    expect(run.status).toBe(1);
  });
});

describe("a run whose workers do not start", () => {
  it("gives the reason, and what the workers said themselves", () => {
    const run = runWith(2, DOES_NOT_START);

    expect(run.output).toContain(
      "A worker process was lost: ended with exit status 3\n",
    );
    expect(run.output).toContain("what the worker says of itself\n");
    expect(run.withoutResult).toEqual(fixtures(2));
    expect(run.status).toBe(1);
  });
});

describe("a run that ends while its workers are at work", () => {
  it("has the last word", () => {
    const run = runWith(2, ENDS_BEFORE_ITS_WORKERS);

    expect(run.withoutResult).toEqual(fixtures(2));
    expect(lastLine(run)).toBe(
      "2 of 2 fixtures have no result, so this run has failed.",
    );
    expect(run.status).toBe(1);
  });
});

describe("a run whose event loop has nothing left to wait for", () => {
  it("fails, and names every fixture that has no result", () => {
    const run = runWith(3, NOTHING_TO_WAIT_FOR);

    expect(run.status).toBe(1);
    expect(run.withoutResult).toEqual(fixtures(3));
  });
});
