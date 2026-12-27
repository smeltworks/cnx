/** Unit tests for CliDiagnostics: what a snapshot can say of a failed launch. */

import CliDiagnostics from "../utils/CliDiagnostics";

describe("CliDiagnostics", () => {
  it("reads the file, the position and the message", () => {
    expect(
      CliDiagnostics.of(
        "Error: tests/adr-004/one.test.cnx:33:22 error[E0870]: no reads\n",
      ),
    ).toEqual([
      {
        file: "tests/adr-004/one.test.cnx",
        line: 33,
        column: 22,
        message: "error[E0870]: no reads",
      },
    ]);
  });

  it.each(["Error: 3:0 not found", "3:0 not found"])(
    "names no file for %j",
    (line) => {
      expect(CliDiagnostics.of(line)).toEqual([
        { line: 3, column: 0, message: "not found" },
      ]);
    },
  );

  it.each(["Error: one.cnx:1:2 first", "1:2 first"])(
    "keeps the indented lines after %j with it",
    (line) => {
      const stderr = `${line}\n    help: one\n\n    help: two\nError: 3:4 second\n`;
      expect(CliDiagnostics.of(stderr).map((one) => one.message)).toEqual([
        "first\n    help: one\n    help: two",
        "second",
      ]);
    },
  );

  it("reads a warning as it reads an error", () => {
    expect(CliDiagnostics.of("Warning: one.cnx:1:2 odd")).toHaveLength(1);
  });

  it.each([
    "",
    "Compilation failed\n",
    "    an indented line after nothing\n",
    "Error: Input not found: one.cnx\n",
  ])("reads no diagnostic in %j", (stderr) => {
    expect(CliDiagnostics.of(stderr)).toEqual([]);
  });
});
