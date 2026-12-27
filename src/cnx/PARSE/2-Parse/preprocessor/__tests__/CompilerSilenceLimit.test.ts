import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CompilerSilenceLimit from "../CompilerSilenceLimit";

const LIMIT = 60_000;

/** As much silence as one part of the limit */
const PART = LIMIT / 60;

/** What the limit uses of a compiler's process, without one, while it runs */
function testCompiler() {
  return {
    exitCode: null as number | null,
    signalCode: null as NodeJS.Signals | null,
    kill: vi.fn(() => true),
    stdout: new PassThrough(),
    stderr: new PassThrough(),
  };
}

/** Until each event of what a pipe was given has been handled */
function delivered(): Promise<void> {
  return new Promise((resolve) => setImmediate(resolve));
}

describe("CompilerSilenceLimit", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setInterval", "clearInterval"] });
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stops a compiler that prints nothing for the whole limit", () => {
    const compiler = testCompiler();
    const limit = new CompilerSilenceLimit(compiler, LIMIT);

    vi.advanceTimersByTime(LIMIT - 1);
    expect(compiler.kill).not.toHaveBeenCalled();

    vi.advanceTimersByTime(1);
    expect(compiler.kill.mock.calls).toEqual([["SIGKILL"]]);
    expect(compiler.stdout.destroyed).toBe(true);
    expect(compiler.stderr.destroyed).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
    expect(limit.end()).toBe("silent");
  });

  it.each(["stdout", "stderr"] as const)(
    "starts the count again with what the compiler prints on %s",
    async (pipe) => {
      const compiler = testCompiler();
      const limit = new CompilerSilenceLimit(compiler, LIMIT);

      for (const _printed of ["once", "again", "a third time"]) {
        vi.advanceTimersByTime(LIMIT - PART);
        compiler[pipe].write("x");
        await delivered();
      }
      vi.advanceTimersByTime(LIMIT - PART);
      expect(compiler.kill).not.toHaveBeenCalled();

      vi.advanceTimersByTime(PART);
      expect(compiler.kill).toHaveBeenCalledTimes(1);
      expect(limit.end()).toBe("silent");
    },
  );

  it("stops a compiler that prints now and then and does not end", async () => {
    const compiler = testCompiler();
    const limit = new CompilerSilenceLimit(compiler, LIMIT);
    const printsFor = async (milliseconds: number): Promise<void> => {
      for (let passed = 0; passed < milliseconds; passed += LIMIT / 2) {
        vi.advanceTimersByTime(LIMIT / 2);
        compiler.stdout.write("x");
        await delivered();
      }
    };

    await printsFor(LIMIT * CompilerSilenceLimit.RUNS - LIMIT / 2);
    expect(compiler.kill).not.toHaveBeenCalled();

    await printsFor(LIMIT / 2);
    expect(compiler.kill.mock.calls).toEqual([["SIGKILL"]]);
    expect(vi.getTimerCount()).toBe(0);
    expect(limit.end()).toBe("endless");
  });

  it.each([
    { ended: { exitCode: 0 } },
    { ended: { exitCode: 1 } },
    { ended: { signalCode: "SIGTERM" as const } },
  ])(
    "waits as long for a program that holds the output of a compiler that ended ($ended), though it prints",
    async ({ ended }) => {
      const compiler = testCompiler();
      const limit = new CompilerSilenceLimit(compiler, LIMIT);

      vi.advanceTimersByTime(PART);
      Object.assign(compiler, ended);
      vi.advanceTimersByTime(LIMIT - PART * 2);
      compiler.stdout.write("x");
      await delivered();
      expect(compiler.stdout.destroyed).toBe(false);

      vi.advanceTimersByTime(PART);
      expect(compiler.stdout.destroyed).toBe(true);
      expect(limit.end()).toBe("outputHeld");
    },
  );

  it("ends with the compiler's run", () => {
    const compiler = testCompiler();
    const limit = new CompilerSilenceLimit(compiler, LIMIT);

    expect(limit.end()).toBeNull();

    expect(vi.getTimerCount()).toBe(0);
    vi.advanceTimersByTime(LIMIT * 2);
    expect(compiler.kill).not.toHaveBeenCalled();
  });

  it("counts the time in which this process hears nothing as one part", async () => {
    vi.useRealTimers();
    const compiler = testCompiler();
    const milliseconds = 60;
    const limit = new CompilerSilenceLimit(compiler, milliseconds);

    // A scan of a large file: no pipe is read and no timer runs
    const end = Date.now() + milliseconds * 2;
    while (Date.now() < end);
    // The next timers to run, the limit's first
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(compiler.kill).not.toHaveBeenCalled();
    expect(limit.end()).toBeNull();
  });
});
