/** Unit tests for CompilerReport: what a compile that failed has to say. */

import CompilerReport from "../utils/CompilerReport";

const ended = {
  status: 1,
  signal: null,
  end: "ended with exit status 1",
  isMissing: false,
  stdout: "",
  stderr: "",
};

describe("CompilerReport", () => {
  it("gives the lines in which the compiler says what is wrong", () => {
    const stderr = [
      "a.c: In function 'main':",
      "a.c:1:2: error: 'x' undeclared",
      "    1 | x;",
      "a.c:2:2: warning: unused",
      "a.c:3:2: sorry, unimplemented: that",
    ].join("\n");
    expect(CompilerReport.of({ ...ended, stderr })).toEqual([
      "a.c:1:2: error: 'x' undeclared",
      "a.c:2:2: warning: unused",
      "a.c:3:2: sorry, unimplemented: that",
    ]);
  });

  it("gives five of them at most", () => {
    const stderr = "a.c:1:2: error: again\n".repeat(9);
    expect(CompilerReport.of({ ...ended, stderr })).toHaveLength(5);
  });

  it("gives the first line of a report without such a line", () => {
    const stderr = "collect2: ld returned 1\nmore\n";
    expect(CompilerReport.of({ ...ended, stderr })).toEqual([
      "collect2: ld returned 1",
    ]);
  });

  it("says how the compiler ended when it printed nothing", () => {
    expect(CompilerReport.of(ended)).toEqual(["ended with exit status 1"]);
  });

  it("takes no finding from a compile that did not finish", () => {
    expect(
      CompilerReport.of({
        ...ended,
        status: null,
        end: "stopped by SIGKILL",
        stderr: "a.c:1:2: warning: the last line it wrote",
      }),
    ).toEqual(["stopped by SIGKILL"]);
  });
});
