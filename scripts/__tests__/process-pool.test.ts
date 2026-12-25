/**
 * Unit tests for ProcessPool: the limit on programs running at once, and how a
 * program's end is reported.
 */
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import ProcessPool from "../utils/ProcessPool";

const NODE = process.execPath;
const TIMEOUT = 20000;

/** A program that notes when it ran, and for how long. */
const NOTE_RUN = `
  const start = Date.now();
  setTimeout(() => {
    require("node:fs").writeFileSync(
      process.argv[1],
      JSON.stringify([start, Date.now()]),
    );
  }, 100);
`;

/** The most runs that were under way at one moment. */
function mostAtOnce(runs: readonly (readonly [number, number])[]): number {
  return Math.max(
    ...runs.map(
      (run) =>
        runs.filter((other) => other[0] <= run[0] && run[0] < other[1]).length,
    ),
  );
}

describe("ProcessPool", () => {
  let dir: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-process-pool-"));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  async function runsUnder(limit: number): Promise<[number, number][]> {
    const pool = new ProcessPool(limit);
    await Promise.all(
      Array.from({ length: 6 }, (_, index) =>
        pool.run(NODE, ["-e", NOTE_RUN, join(dir, `${index}.json`)], TIMEOUT),
      ),
    );
    return readdirSync(dir).map(
      (name) =>
        JSON.parse(readFileSync(join(dir, name), "utf-8")) as [number, number],
    );
  }

  it("runs one program at a time under a limit of 1", async () => {
    const runs = await runsUnder(1);
    expect(runs).toHaveLength(6);
    expect(mostAtOnce(runs)).toBe(1);
  });

  it("runs programs side by side, and never more than the limit", async () => {
    const runs = await runsUnder(3);
    expect(runs).toHaveLength(6);
    expect(mostAtOnce(runs)).toBeGreaterThan(1);
    expect(mostAtOnce(runs)).toBeLessThanOrEqual(3);
  });

  it("returns null for exit 0", async () => {
    const pool = new ProcessPool(1);
    expect(await pool.run(NODE, ["-e", ""], TIMEOUT)).toBeNull();
  });

  it("returns the exit status and both streams of a failure", async () => {
    const program =
      'console.log("found"); console.error("noise"); process.exitCode = 3;';
    const failure = await new ProcessPool(1).run(
      NODE,
      ["-e", program],
      TIMEOUT,
    );
    expect(failure).toEqual({
      message: "ended with exit status 3",
      status: 3,
      signal: undefined,
      stdout: "found\n",
      stderr: "noise\n",
    });
  });

  it.each([
    ["is stopped by it", "setInterval(() => {}, 9)"],
    [
      "then exits 0",
      'process.on("SIGTERM", () => process.exit(0)); setInterval(() => {}, 9)',
    ],
    [
      "then exits 1",
      'process.on("SIGTERM", () => process.exit(1)); setInterval(() => {}, 9)',
    ],
  ])(
    "gives no exit status to a program that reaches its limit and %s",
    async (_what, program) => {
      const failure = await new ProcessPool(1).run(NODE, ["-e", program], 1000);
      expect(failure).toMatchObject({
        message: "stopped at its time limit of 1 s",
        status: undefined,
      });
    },
  );

  it.each([
    ["is not there", "cnx-no-such-program", [], "ENOENT"],
    ["gets arguments the system does not take", NODE, ["a\0b"], "null bytes"],
    [
      "prints more than Node keeps",
      NODE,
      ["-e", "process.stdout.write('x'.repeat(2 ** 21))"],
      "maxBuffer",
    ],
  ])(
    "gives no exit status to a program that %s",
    async (_what, command, args, message) => {
      const failure = await new ProcessPool(1).run(command, args, TIMEOUT);
      expect(failure).toMatchObject({ status: undefined });
      expect(failure!.message).toContain(message);
    },
  );

  it("goes on after a failure", async () => {
    const pool = new ProcessPool(1);
    await pool.run("cnx-no-such-program", [], TIMEOUT);
    expect(await pool.run(NODE, ["-e", ""], TIMEOUT)).toBeNull();
  });
});
