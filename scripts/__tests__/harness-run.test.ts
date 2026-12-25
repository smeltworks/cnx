/**
 * A run of the harness takes seconds on an idle machine and minutes on a slow
 * or busy one. So a test file that can start one has more time for each test
 * than the others, and importing HarnessRun is all that it takes.
 */

import "./HarnessRun";

describe("a test file that imports HarnessRun", () => {
  it("has five minutes for each test", ({ task }) => {
    expect(task.timeout).toBe(300_000);
  });
});
