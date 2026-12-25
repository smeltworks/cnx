import { describe, expect, it } from "vitest";

import UnitFailure from "../UnitFailure";

/** A failure as `execFile` rejects with one */
function failure(fields: Record<string, unknown>): Error {
  return Object.assign(new Error("Command failed"), fields);
}

/** ADR-010, E0975: why a file the build compiles was not read */
describe("UnitFailure.why", () => {
  it("names the header GCC did not find", () => {
    const stderr =
      "main.c:1:10: fatal error: gone.h: No such file or directory\ncompilation terminated.\n";

    expect(UnitFailure.why(failure({ code: 1, stderr }))).toBe(
      "a header it includes, 'gone.h', is not found",
    );
  });

  it("names the header Clang did not find", () => {
    const stderr = "main.c:1:10: fatal error: 'sub/gone.h' file not found\n";

    expect(UnitFailure.why(failure({ code: 1, stderr }))).toBe(
      "a header it includes, 'sub/gone.h', is not found",
    );
  });

  it("says the compiler printed nothing when it was stopped at its limit", () => {
    expect(
      UnitFailure.why(failure({ killed: true, signal: "SIGKILL", code: null })),
    ).toBe("its compiler prints nothing for 60 seconds");
  });

  it("says the compiler printed too much", () => {
    expect(
      UnitFailure.why(
        failure({ code: "ERR_CHILD_PROCESS_STDIO_MAXBUFFER", killed: true }),
      ),
    ).toBe("its compiler prints more than 256 MiB for it");
  });

  it("says the compiler cannot be run when it is not there", () => {
    expect(UnitFailure.why(failure({ code: "ENOENT" }))).toBe(
      "its compiler cannot be run",
    );
  });

  it("says the compiler fails, with the first error it gives, on any other failure", () => {
    const stderr =
      "/home/someone/main.c:1:2: error: #error stop here\n/home/someone/main.c:2:1: error: later\n";

    expect(UnitFailure.why(failure({ code: 1, stderr }))).toBe(
      "its compiler fails on it: #error stop here",
    );
    expect(UnitFailure.why(failure({ code: 1, stderr: "killed\n" }))).toBe(
      "its compiler fails on it",
    );
    expect(UnitFailure.why("not an error")).toBe("its compiler fails on it");
  });
});
