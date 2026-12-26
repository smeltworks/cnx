import { PassThrough } from "node:stream";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** The options each run was started with */
const started: object[] = [];

// A compiler that prints nothing, and ends only when it is stopped
vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:child_process")>()),
  execFile: (
    _file: string,
    _args: readonly string[],
    options: object,
    done: (error: Error, stdout: string, stderr: string) => void,
  ) => {
    started.push(options);
    return {
      stdin: { on: () => undefined, end: () => undefined },
      stdout: new PassThrough(),
      stderr: new PassThrough(),
      exitCode: null,
      signalCode: null,
      kill: (signal: string) => {
        done(
          Object.assign(new Error("Command failed"), {
            killed: true,
            signal,
            code: null,
          }),
          "",
          "",
        );
        return true;
      },
    };
  },
}));

const { default: testPreprocessor } = await import("./testPreprocessor");

/** ADR-010, E0975: a file the build compiles whose compiler falls silent */
describe("Preprocessor.readUnit with a compiler that prints nothing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it("stops the run after 60 seconds and says so", async () => {
    const preprocessor = testPreprocessor(undefined, {
      name: "gcc",
      cc: "gcc",
      cxx: "g++",
      cpp: "gcc",
      isCrossCompiler: false,
    });
    const settled = vi.fn();

    const reading = preprocessor
      .readUnit(
        { args: ["main.c"], directory: "/work", file: "/work/main.c", key: [] },
        () => ({ callers: [], unfollowed: [], defined: [] }),
      )
      .finally(settled);
    await vi.advanceTimersByTimeAsync(59_999);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);

    await expect(reading).resolves.toEqual({
      kind: "unread",
      why: "its compiler prints nothing for 60 seconds",
    });
    // Node's own limit cuts off what a compiler printed and calls it whole
    expect(started).toEqual([
      expect.not.objectContaining({ timeout: expect.anything() }),
    ]);
  });
});
