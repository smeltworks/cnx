import { describe, expect, it, vi } from "vitest";

/** The options each run was started with */
const started: { timeout?: number; killSignal?: string }[] = [];

// Each run is stopped as `execFile` stops one that outlives its timeout
vi.mock("node:child_process", async (importOriginal) => ({
  ...(await importOriginal<typeof import("node:child_process")>()),
  execFile: (
    _file: string,
    _args: readonly string[],
    options: { timeout?: number; killSignal?: string },
    done: (error: Error, stdout: string, stderr: string) => void,
  ) => {
    started.push(options);
    setTimeout(() =>
      done(
        Object.assign(new Error("Command failed"), {
          killed: true,
          signal: options.killSignal ?? "SIGTERM",
          code: null,
        }),
        "",
        "",
      ),
    );
    return { stdin: { on: () => undefined, end: () => undefined } };
  },
}));

const { default: testPreprocessor } = await import("./testPreprocessor");

/** ADR-010, E0975: a file the build compiles whose compiler does not finish */
describe("Preprocessor.readUnit with a compiler that does not finish", () => {
  it("stops the run after 60 seconds and says so", async () => {
    const preprocessor = testPreprocessor(undefined, {
      name: "gcc",
      cc: "gcc",
      cxx: "g++",
      cpp: "gcc",
      isCrossCompiler: false,
    });

    const reading = await preprocessor.readUnit(
      { args: ["main.c"], directory: "/work", file: "/work/main.c", key: [] },
      () => ({ callers: [], unfollowed: [], defined: [] }),
    );

    expect(started).toEqual([
      expect.objectContaining({ timeout: 60_000, killSignal: "SIGKILL" }),
    ]);
    expect(reading).toEqual({
      kind: "unread",
      why: "its compiler does not finish in 60 seconds",
    });
  });
});
