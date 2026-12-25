import ProcessEnd from "../utils/ProcessEnd";

/**
 * How each end of a program is worded. The facts come as Node gives them, so
 * more than one can be there: a program that its limit stopped has a signal
 * too, and one that never started has a status of null.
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
      end: { status: null, signal: null, error: new Error("spawn x ENOENT") },
      words: "spawn x ENOENT",
    },
  ])("says '$words'", ({ end, words }) => {
    expect(ProcessEnd.describe(end)).toBe(words);
  });
});
