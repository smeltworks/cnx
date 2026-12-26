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

  /** A read of `main.c` that `stop` may end, and what is told when it settles */
  function reads(stop: AbortSignal) {
    const settled = vi.fn();
    const reading = testPreprocessor(undefined, {
      name: "gcc",
      cc: "gcc",
      cxx: "g++",
      cpp: "gcc",
      isCrossCompiler: false,
    })
      .readUnit(
        {
          args: ["main.c"],
          directory: "/work",
          file: "/work/main.c",
          key: [],
          stop,
        },
        () => ({ callers: [], unfollowed: [], defined: [] }),
      )
      .finally(settled);
    return { reading, settled };
  }

  it("stops the run after 60 seconds and says so", async () => {
    const { reading, settled } = reads(new AbortController().signal);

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

  it("stops the run at once when nothing asks for what it reads", async () => {
    const stop = new AbortController();
    const { reading, settled } = reads(stop.signal);
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).not.toHaveBeenCalled();

    stop.abort();

    await expect(reading).resolves.toMatchObject({ kind: "unread" });
  });
});
