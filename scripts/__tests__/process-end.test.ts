import ProcessEnd from "../utils/ProcessEnd";

/**
 * How each end of a program is worded. The facts come as Node gives them, so
 * more than one can be there: a program that its limit stopped has a signal
 * too, and one that never started has a status of null. Node also stops a
 * program that prints more than it keeps, and only the error says why.
 */
describe("ProcessEnd.describe", () => {
  it.each([
    {
      end: { status: 3, signal: null },
      words: "ended with exit status 3",
    },
    {
      end: { status: null, signal: "SIGKILL" },
      words: "stopped by SIGKILL",
    },
    {
      end: { status: null, signal: "SIGTERM", timeLimit: 1_800_000 },
      words: "stopped at its time limit of 1800 s",
    },
    {
      end: { status: null, signal: "SIGTERM", outputLimit: 64 * 1024 * 1024 },
      words: "stopped at its output limit of 64 MiB",
    },
    {
      end: { status: null, signal: null, error: new Error("spawn x ENOENT") },
      words: "spawn x ENOENT",
    },
    {
      end: {
        status: null,
        signal: "SIGTERM",
        timeLimit: 1_800_000,
        error: new Error("spawnSync x ENOBUFS"),
      },
      words: "spawnSync x ENOBUFS",
    },
  ])("says '$words'", ({ end, words }) => {
    expect(ProcessEnd.describe(end)).toBe(words);
  });
});
