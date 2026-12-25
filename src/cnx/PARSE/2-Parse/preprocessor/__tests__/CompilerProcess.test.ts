import { existsSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CompilerProcess from "../CompilerProcess";

/** Only the test makes this much silence pass, on its own clock */
const SILENCE = 60_000;

let directory: string;

beforeEach(() => {
  directory = mkdtempSync(join(tmpdir(), "cnx-compiler-process-"));
  vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
});

afterEach(() => {
  vi.useRealTimers();
  rmSync(directory, { recursive: true, force: true });
});

/** Runs `script` in node, which stands in for a compiler, with a limit */
function runs(script: string): Promise<{ stdout: string; stderr: string }> {
  return CompilerProcess.run(
    process.execPath,
    ["-e", script],
    { content: null, cwd: directory, silence: SILENCE },
    1024,
  );
}

/**
 * Until `file` is there, which a step of a process writes, and what the
 * process printed before that step has been read
 */
async function written(file: string): Promise<void> {
  while (!existsSync(join(directory, file))) {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  // Pipes are read between a timer and the next immediate
  await new Promise((resolve) => setImmediate(resolve));
}

/**
 * What a compiler starts, as gcc starts cc1: it holds the compiler's pipes,
 * says when the compiler is gone, and goes on until the test's directory is
 */
const STARTED = `
  const { existsSync, writeFileSync } = require("node:fs");
  const compiler = Number(process.argv[1]);
  const directory = process.cwd();
  process.stdout.write("part of it", () => writeFileSync("printed", ""));
  setInterval(() => {
    if (!existsSync(directory)) process.exit();
    if (process.ppid !== compiler && !existsSync("alone")) writeFileSync("alone", "");
  }, 5);
`;

describe("CompilerProcess.run with a limit of silence", () => {
  it("gives what a compiler printed, and leaves no timer behind", async () => {
    await expect(
      runs(`process.stdout.write("out"); process.stderr.write("err");`),
    ).resolves.toEqual({ stdout: "out", stderr: "err" });

    expect(vi.getTimerCount()).toBe(0);
  });

  it("rejects with what a compiler printed that fails, and leaves no timer behind", async () => {
    await expect(
      runs(`process.stdout.write("out"); process.exitCode = 3;`),
    ).rejects.toMatchObject({ code: 3, killed: false, stdout: "out" });

    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    {
      title: "that goes on",
      then: "",
      step: "printed",
    },
    {
      title: "that ended with 0 while what it started goes on",
      then: ".unref()",
      step: "alone",
    },
  ])(
    "gives up a silent compiler $title, with what it printed",
    async ({ then, step }) => {
      const run = runs(
        `require("node:child_process").spawn(
           process.execPath,
           ["-e", ${JSON.stringify(STARTED)}, String(process.pid)],
           { stdio: "inherit" },
         )${then};`,
      );
      const given = expect(run).rejects.toMatchObject({
        killed: true,
        stdout: "part of it",
      });
      await written("printed");
      await written(step);

      vi.advanceTimersByTime(SILENCE * 2);

      await given;
    },
  );
});
