/**
 * Unit tests for ProcessPool: the limit on programs running at once, and how a
 * program's end is reported.
 */
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import ProcessPool from "../utils/ProcessPool";
import ToolProcess from "../utils/ToolProcess";

const NODE = process.execPath;
const TIMEOUT = ToolProcess.TIME_LIMIT;

/**
 * A program that notes when it ran, and for how long. It waits until as many
 * have started as may run side by side, so a loaded machine cannot keep them
 * apart: only a pool that never starts the next one can.
 */
const NOTE_RUN = `
  const { readdirSync, writeFileSync } = require("node:fs");
  const [, dir, name, together] = process.argv;
  const start = Date.now();
  writeFileSync(dir + "/" + name + ".started", "");
  let looks = 0;
  const timer = setInterval(() => {
    looks += 1;
    const started = readdirSync(dir).filter((file) => file.endsWith(".started"));
    if (started.length < Number(together) && looks < 300) return;
    clearInterval(timer);
    writeFileSync(
      dir + "/" + name + ".json",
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
        pool.run(NODE, ["-e", NOTE_RUN, dir, `${index}`, `${limit}`], TIMEOUT),
      ),
    );
    return readdirSync(dir)
      .filter((file) => file.endsWith(".json"))
      .map(
        (file) =>
          JSON.parse(readFileSync(join(dir, file), "utf-8")) as [
            number,
            number,
          ],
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
    expect(mostAtOnce(runs)).toBe(3);
  });

  it("returns null for exit 0", async () => {
    const pool = new ProcessPool(1);
    expect(await pool.run(NODE, ["-e", ""], TIMEOUT)).toBeNull();
  });

  it("keeps more than Node's default output limit", async () => {
    const program =
      'console.log("x".repeat(2 * 1024 * 1024)); process.exitCode = 3;';
    const failure = await new ProcessPool(1).run(
      NODE,
      ["-e", program],
      TIMEOUT,
    );
    expect(failure).toMatchObject({ status: 3 });
    expect(failure!.stdout).toHaveLength(2 * 1024 * 1024 + 1);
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
  ])(
    "gives no exit status to a program that %s",
    async (_what, command, args, message) => {
      const failure = await new ProcessPool(1).run(command, args, TIMEOUT);
      expect(failure).toMatchObject({ status: undefined });
      expect(failure!.message).toContain(message);
    },
  );

  it.each(["stdout", "stderr"])(
    "names the output limit to a program that prints more on %s",
    async (stream) => {
      const program = `process.${stream}.write("x".repeat(${ToolProcess.OUTPUT_LIMIT + 1}))`;
      const failure = await new ProcessPool(1).run(
        NODE,
        ["-e", program],
        TIMEOUT,
      );
      expect(failure).toMatchObject({
        message: "stopped at its output limit of 64 MiB",
        status: undefined,
      });
    },
  );

  it("goes on after a failure", async () => {
    const pool = new ProcessPool(1);
    await pool.run("cnx-no-such-program", [], TIMEOUT);
    expect(await pool.run(NODE, ["-e", ""], TIMEOUT)).toBeNull();
  });
});
