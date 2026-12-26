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
function runs(
  script: string,
  stop?: AbortSignal,
): Promise<{ stdout: string; stderr: string }> {
  return CompilerProcess.run(
    process.execPath,
    ["-e", script],
    { content: null, cwd: directory, silence: SILENCE, stop },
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
 * says once when the compiler is gone, and goes on until the test's directory
 * is, or for a minute
 */
const STARTED = `
  const { existsSync, writeFileSync } = require("node:fs");
  const compiler = Number(process.argv[1]);
  const directory = process.cwd();
  process.stdout.write("part of it", () => writeFileSync("printed", ""));
  setTimeout(() => process.exit(), 60_000);
  let isAlone = false;
  setInterval(() => {
    if (!existsSync(directory)) process.exit();
    if (isAlone || process.ppid === compiler) return;
    isAlone = true;
    writeFileSync("alone", "");
  }, 5);
`;

/** A compiler that starts it, and then does `then` with it */
const starts = (then: string): string =>
  `const started = require("node:child_process").spawn(
     process.execPath,
     ["-e", ${JSON.stringify(STARTED)}, String(process.pid)],
     { stdio: "inherit" },
   );
   ${then}`;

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
    ).rejects.toMatchObject({ code: 3, stopped: null, stdout: "out" });

    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    {
      title: "stops a silent compiler",
      then: "",
      step: "printed",
      failure: { stopped: "silent" },
    },
    {
      title: "gives up what a compiler that ended with 0 left open",
      then: "started.unref();",
      step: "alone",
      failure: { stopped: "outputHeld" },
    },
    {
      title: "says how a compiler failed that left its output open",
      then: "started.unref(); process.exitCode = 3;",
      step: "alone",
      failure: { code: 3, stopped: null },
    },
  ])("$title, with what it printed", async ({ then, step, failure }) => {
    const run = runs(starts(then));
    const given = expect(run).rejects.toMatchObject({
      ...failure,
      stdout: "part of it",
    });
    await written("printed");
    await written(step);

    vi.advanceTimersByTime(SILENCE * 2);

    await given;
    // Nothing writes to the directory after this, which `afterEach` removes
    await written("alone");
  });

  it.each([
    { title: "that still runs", then: "", step: "printed" },
    // Its pipes are open after it, so it ended with 0 and its output is cut off
    { title: "that ended with 0", then: "started.unref();", step: "alone" },
  ])(
    "stops a compiler $title when nothing asks for it any more",
    async ({ then, step }) => {
      const stop = new AbortController();
      const run = runs(starts(then), stop.signal);
      const given = expect(run).rejects.toMatchObject({ stopped: null });
      await written("printed");
      await written(step);

      stop.abort();

      await given;
      expect(vi.getTimerCount()).toBe(0);
      // Nothing writes to the directory after this, which `afterEach` removes
      await written("alone");
    },
  );
});
