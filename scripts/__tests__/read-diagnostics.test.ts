/**
 * What the test runner writes into an `.expected.error` has one reader, which the
 * scope-context matrix and the sample of `repeated-runs.test.ts` both ask.
 */

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import DiagnosticManifest from "../diagnostics/DiagnosticManifest";
import ExpectedDiagnostics from "../diagnostics/ExpectedDiagnostics";
import TestList from "../runner/TestList";
import FileScanner from "../utils/FileScanner";
import SourceModule from "../utils/SourceModule";

describe("the reader of an .expected.error", () => {
  it("reads the file, the position and the codes of each diagnostic", () => {
    const snapshot = [
      "3:9 error[E0427]: 'x' is not defined",
      "       help: Declare 'x' before 12:4",
      "tests/a/lib.cnx:7:0 warning[E0896]: cnx cannot see how 'f' uses it",
      "9:2 mismatched input ';' expecting an expression",
      "",
    ].join("\n");
    expect(ExpectedDiagnostics.read(snapshot)).toEqual([
      { file: null, line: 3, column: 9, codes: ["E0427"] },
      { file: "tests/a/lib.cnx", line: 7, column: 0, codes: ["E0896"] },
      { file: null, line: 9, column: 2, codes: [DiagnosticManifest.UNCODED] },
    ]);
  });

  it("finds the one of every fixture that has one, and a diagnostic in it", () => {
    const tests = join(SourceModule.rootDir, "tests");
    const snapshots = FileScanner.findTestFiles(tests)
      .map((fixture) => TestList.expected(fixture, "error"))
      .filter((path) => existsSync(path));
    expect(snapshots).not.toEqual([]);
    expect(new Set(snapshots)).toEqual(
      new Set(FileScanner.findFiles(tests, ".expected.error")),
    );
    const unread = snapshots.filter(
      (path) =>
        ExpectedDiagnostics.read(readFileSync(path, "utf-8")).length === 0,
    );
    expect(unread).toEqual([]);
  });
});
