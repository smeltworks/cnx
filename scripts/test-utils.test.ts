/**
 * Tests for test-utils.ts shared module
 *
 * This test file is written BEFORE test-utils.ts exists (TDD approach).
 * It verifies the public API contract for the shared test utilities.
 */

import { mkdtempSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { tmpdir } from "node:os";
import NodeFileSystem from "../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TestUtils from "./test-utils";
import TargetMatrix from "./TargetMatrix";

// Import shared types
import ITools from "./types/ITools";
import ITestResult from "./types/ITestResult";
import IValidationResult from "./types/IValidationResult";
import TestMarkers from "./TestMarkers";
import type TTestMode from "./types/TTestMode";
import SourceModule from "./utils/SourceModule";
import TargetToolchain from "../src/cnx/utils/TargetToolchain";

const matrix = new TargetMatrix(NodeFileSystem.instance);

describe("test-utils exports", () => {
  it("should export ITools interface", () => {
    // TypeScript compile-time check - just verify we can use the type
    // `cppcheck`, `clangTidy` and `misra` were removed from ITools when static
    // analysis moved to the `npm run validate:c` batch step. This literal kept
    // naming them, and the assertion is a compile-time one -- so it was silently
    // wrong for as long as `scripts/` sat outside tsconfig's `include` (#1489).
    const tools: ITools = {
      gcc: true,
      matrix,
    };
    expect(tools.gcc).toBe(true);
  });

  it("should export ITestResult interface", () => {
    const result: ITestResult = {
      passed: true,
      message: "Test message",
    };
    expect(result.passed).toBe(true);
  });

  it("should export IValidationResult interface", () => {
    const result: IValidationResult = {
      valid: true,
      message: "Validation passed",
    };
    expect(result.valid).toBe(true);
  });
});

describe("TestUtils.nullPointerConstantFlags (#1610)", () => {
  const host = { driverPrefix: "", archFlags: [], cmsisCore: false };
  const avr = { driverPrefix: "avr-", archFlags: [], cmsisCore: false };
  const arm = {
    driverPrefix: "arm-none-eabi-",
    archFlags: [],
    cmsisCore: true,
  };

  it("rejects a literal 0 used as a null pointer in host C++", () => {
    expect(TestUtils.nullPointerConstantFlags("g++", host)).toEqual([
      "-Wzero-as-null-pointer-constant",
    ]);
  });

  it("asks nothing of C, where the flag does not exist", () => {
    expect(TestUtils.nullPointerConstantFlags("gcc", host)).toEqual([]);
  });

  it("rejects it in Cortex-M C++ too", () => {
    expect(TestUtils.nullPointerConstantFlags("g++", arm)).toEqual([
      "-Wzero-as-null-pointer-constant",
    ]);
  });

  it("asks nothing of the AVR driver (avr-g++ 7.3 misfires, #2327)", () => {
    expect(TestUtils.nullPointerConstantFlags("g++", avr)).toEqual([]);
  });
});

describe("normalize", () => {
  it("should trim trailing whitespace from each line", () => {
    const input = "line1   \nline2  \nline3";
    const expected = "line1\nline2\nline3";
    expect(TestUtils.normalize(input)).toBe(expected);
  });

  it("should normalize line endings", () => {
    const input = "line1\r\nline2\nline3\r\n";
    // After split on \n, \r remains at end of lines, trimEnd removes it
    const result = TestUtils.normalize(input);
    expect(result).not.toContain("\r");
  });

  it("should trim leading and trailing whitespace from the whole string", () => {
    const input = "  \n  content  \n  ";
    const result = TestUtils.normalize(input);
    expect(result).toBe("content");
  });

  it("should handle empty string", () => {
    expect(TestUtils.normalize("")).toBe("");
  });

  it("should handle single line", () => {
    expect(TestUtils.normalize("hello world  ")).toBe("hello world");
  });
});

describe("hasNoWarningsMarker", () => {
  it("should return true for source with // test-no-warnings marker", () => {
    const source = "// test-no-warnings\nvoid main() {}";
    expect(TestUtils.hasNoWarningsMarker(source)).toBe(true);
  });

  it("should return true with extra whitespace in marker", () => {
    const source = "//   test-no-warnings   \nvoid main() {}";
    expect(TestUtils.hasNoWarningsMarker(source)).toBe(true);
  });

  it("should return true when the marker is indented", () => {
    const source = "code();\n    // test-no-warnings\nvoid main() {}";
    expect(TestUtils.hasNoWarningsMarker(source)).toBe(true);
  });

  it("should be case sensitive, and say so loudly (#1555 review)", () => {
    // Reversed deliberately. Seven marker rows carried `i` and
    // `test-execution` did not, so `// TEST-ERROR` was a valid marker while
    // `// TEST-EXECUTION` was a hard error -- two spelling policies in a table
    // promising one spelling each. Settled strict: that is what the promise
    // means, and it is free, since all 1492 marker lines in the corpus are
    // lowercase.
    const source = "// TEST-NO-WARNINGS\nvoid main() {}";
    expect(TestUtils.hasNoWarningsMarker(source)).toBe(false);

    // Not ignored, though -- which is the half that matters. `MARKER_SHAPED`
    // keeps its `i`, so the wrong case is caught as an ATTEMPT at a marker and
    // reported, rather than silently doing nothing. Without this the change
    // above would trade one silence for another.
    expect(TestMarkers.findUnrecognizedSpellings(source)).toEqual([
      { marker: "test-no-warnings", line: 1, text: "// TEST-NO-WARNINGS" },
    ]);
  });

  it("should return false for source without marker", () => {
    const source = "void main() {}";
    expect(TestUtils.hasNoWarningsMarker(source)).toBe(false);
  });

  it("should return false for the block form (#1555)", () => {
    // Reversed deliberately. The block form was the ONLY spelling read, which
    // predates #239's extraction and was pinned afterwards by a
    // characterization test of what that extraction found -- never a decision.
    // Every other marker is a line comment, and the corpus had settled it 954
    // to 17, so the line form is canonical and this spelling is now rejected.
    // A fixture still carrying it is caught by marker-spellings.test.ts, not
    // ignored.
    const source = "/* test-no-warnings */\nvoid main() {}";
    expect(TestUtils.hasNoWarningsMarker(source)).toBe(false);
  });

  it("should return false for prose that merely mentions the marker", () => {
    // Negative control. The check above catches under-recognition; this one
    // catches over-recognition, which a looser regex would have introduced --
    // three of the guard's first six hits were prose exactly like this.
    const source =
      "// This fixture is test-no-warnings rather than test-execution\nvoid main() {}";
    expect(TestUtils.hasNoWarningsMarker(source)).toBe(false);
  });
});

describe("getOutputPath", () => {
  it("should return a path in the temp directory", () => {
    const result = TestUtils.getOutputPath("/path/to/test.test.cnx");
    expect(result).toContain("cnx-test-");
    expect(result).toContain("test");
  });

  it("should generate unique paths for the same input", () => {
    const path1 = TestUtils.getOutputPath("/path/to/test.test.cnx");
    const path2 = TestUtils.getOutputPath("/path/to/test.test.cnx");
    expect(path1).not.toBe(path2);
  });
});

/**
 * Regression test: transpile-only tests must still validate .expected.h files
 *
 * Issue: PR #524 broke header validation for transpile-only tests because the
 * condition `!isTranspileOnly` caused header validation to be skipped even when
 * .expected.h files existed. This allowed stale .expected.h files to go undetected.
 *
 * This test ensures the fix remains in place by verifying that a transpile-only
 * test with a mismatched .expected.h file correctly FAILS.
 */
describe("runTest header validation", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-regression-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("should validate .expected.h even for c-only tests (regression)", async () => {
    // Create a minimal c-only test
    const cnxContent = `// test-c-only
u32 testVar;
`;
    const cnxFile = join(tempDir, "hdrchk.test.cnx");
    writeFileSync(cnxFile, cnxContent);

    // Create matching .expected.c (exact format from transpiler)
    const expectedC = `/**
 * generated by cnx from: hdrchk.test.cnx
 * A safer C for embedded systems
 */

#include "hdrchk.test.h"

#include <stdint.h>

// test-c-only
const uint32_t testVar = 0;
`;
    writeFileSync(join(tempDir, "hdrchk.expected.c"), expectedC);

    // Create MISMATCHED .expected.h (intentionally wrong - has WRONG_VAR)
    // #1517: no `<stdbool.h>` -- this header declares no `bool`, so the
    // transpiler no longer emits one. Leaving it here would make the
    // fixture differ for TWO reasons and pass even if the variable name
    // it exists to catch were corrected.
    const wrongExpectedH = `#ifndef HDRCHK_TEST_H
#define HDRCHK_TEST_H

/**
 * generated by cnx from: hdrchk.test.cnx
 * Header file for cross-language interoperability
 */

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* External variables */
extern uint32_t WRONG_VAR_NAME;

#ifdef __cplusplus
}
#endif

#endif /* HDRCHK_TEST_H */
`;
    writeFileSync(join(tempDir, "hdrchk.expected.h"), wrongExpectedH);

    // Run the test - it should FAIL due to header mismatch
    // runTest(cnxFile, updateMode, tools, rootDir)
    const tools: ITools = { gcc: false, matrix }; // Skip GCC for speed
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);

    // The test MUST fail with header mismatch. The message now also names the
    // first differing line (issue #1471) rather than just "C header mismatch"
    // -- exact guard-name formatting isn't this test's concern, so assert the
    // substance and leave the precise wording to TestUtils.firstDifference's
    // own tests.
    expect(result.passed).toBe(false);
    expect(result.message).toContain("C header mismatch");
    expect(result.message).toContain("First difference at line 1");
  });

  it("fails a C-mode run whose .hpp include forces C++ output (#1314)", async () => {
    // #1319 removed the CAUSE this guard was written for. A .hpp include used to
    // silently switch the run to C++, leaving a c-only fixture comparing against
    // a `.c` the transpiler never wrote -- 44 fixtures stayed green that way.
    // A C-mode run now says so (`--no-cpp`), and C++ met there is E0507
    // (#1844), so the run fails before any snapshot is read. The guard itself is kept: it still
    // covers a C-mode run producing no `.c` for any other reason.
    writeFileSync(
      join(tempDir, "thing.hpp"),
      "#pragma once\nnamespace Thing { struct Config { int v; }; }\n",
    );
    const cnxFile = join(tempDir, "forced.test.cnx");
    writeFileSync(
      cnxFile,
      '// test-c-only\n#include "thing.hpp"\n\nu32 main() { return 0; }\n',
    );

    const tools: ITools = { gcc: false, matrix };
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);

    expect(result.passed).toBe(false);
    expect(result.message).toContain("E0507");
  });

  it("should pass when .expected.h matches for c-only tests", async () => {
    // Create a minimal c-only test
    const cnxContent = `// test-c-only
u32 goodVar;
`;
    const cnxFile = join(tempDir, "hdrmatch.test.cnx");
    writeFileSync(cnxFile, cnxContent);

    // Create matching .expected.c (exact format from transpiler)
    const expectedC = `/**
 * generated by cnx from: hdrmatch.test.cnx
 * A safer C for embedded systems
 */

#include "hdrmatch.test.h"

#include <stdint.h>

// test-c-only
const uint32_t goodVar = 0;
`;
    writeFileSync(join(tempDir, "hdrmatch.expected.c"), expectedC);

    // Create CORRECT .expected.h (exact format from transpiler)
    const correctExpectedH = `#ifndef CNX_HDRMATCH_TEST_H
#define CNX_HDRMATCH_TEST_H

/**
 * generated by cnx from: hdrmatch.test.cnx
 * Header file for cross-language interoperability
 */

#include <stdint.h>

#ifdef __cplusplus
extern "C" {
#endif

/* External variables */
extern const uint32_t goodVar;

#ifdef __cplusplus
}
#endif

#endif /* CNX_HDRMATCH_TEST_H */
`;
    writeFileSync(join(tempDir, "hdrmatch.expected.h"), correctExpectedH);

    // Run the test - it should PASS
    // runTest(cnxFile, updateMode, tools, rootDir)
    const tools: ITools = { gcc: false, matrix };
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);

    expect(result.passed).toBe(true);
  });
});

describe("checkForStaleErrorTestArtifacts", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-stale-artifacts-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("should return null when no stale artifacts exist", () => {
    const basePath = join(tempDir, "test-error");

    const result = TestUtils.checkForStaleErrorTestArtifacts(basePath);
    expect(result).toBeNull();
  });

  it("should detect stale .test.c file", () => {
    const basePath = join(tempDir, "test-error");
    writeFileSync(`${basePath}.test.c`, "// stale artifact\n");

    const result = TestUtils.checkForStaleErrorTestArtifacts(basePath);
    expect(result).not.toBeNull();
    expect(result?.passed).toBe(false);
    expect(result?.message).toContain("stale generated artifacts");
    expect(result?.message).toContain("test-error.test.c");
  });

  it("should detect stale .test.cpp file", () => {
    const basePath = join(tempDir, "test-error");
    writeFileSync(`${basePath}.test.cpp`, "// stale artifact\n");

    const result = TestUtils.checkForStaleErrorTestArtifacts(basePath);
    expect(result).not.toBeNull();
    expect(result?.passed).toBe(false);
    expect(result?.message).toContain("test-error.test.cpp");
  });

  it("should detect stale .test.h file", () => {
    const basePath = join(tempDir, "test-error");
    writeFileSync(`${basePath}.test.h`, "// stale artifact\n");

    const result = TestUtils.checkForStaleErrorTestArtifacts(basePath);
    expect(result).not.toBeNull();
    expect(result?.passed).toBe(false);
    expect(result?.message).toContain("test-error.test.h");
  });

  it("should detect stale .test.hpp file", () => {
    const basePath = join(tempDir, "test-error");
    writeFileSync(`${basePath}.test.hpp`, "// stale artifact\n");

    const result = TestUtils.checkForStaleErrorTestArtifacts(basePath);
    expect(result).not.toBeNull();
    expect(result?.passed).toBe(false);
    expect(result?.message).toContain("test-error.test.hpp");
  });

  it("should detect multiple stale artifacts", () => {
    const basePath = join(tempDir, "test-error");
    writeFileSync(`${basePath}.test.c`, "// stale C\n");
    writeFileSync(`${basePath}.test.h`, "// stale H\n");

    const result = TestUtils.checkForStaleErrorTestArtifacts(basePath);
    expect(result).not.toBeNull();
    expect(result?.passed).toBe(false);
    expect(result?.message).toContain("test-error.test.c");
    expect(result?.message).toContain("test-error.test.h");
  });

  it("should include git rm command in error message", () => {
    const basePath = join(tempDir, "test-error");
    writeFileSync(`${basePath}.test.c`, "// stale artifact\n");

    const result = TestUtils.checkForStaleErrorTestArtifacts(basePath);
    expect(result).not.toBeNull();
    expect(result?.actual).toContain("git rm");
  });
});

describe("a header the run did not write is not read as one", () => {
  // #1314 made the implementation file the CLI's answer and left the header
  // on an existence check, so a committed `.test.h` that no run writes any
  // more was read as the run's header and compared against a `.expected.h`
  // just as stale. Put the existence check back and the leftover test goes
  // red, as does the stale-against-stale run below.
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-unwritten-header-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("reads a header the CLI reports writing", () => {
    const header = join(tempDir, "x.test.h");
    writeFileSync(header, "/* written */\n");
    expect(TestUtils.readReportedHeader(header, [header])).toBe(
      "/* written */\n",
    );
  });

  it("does not read a leftover header the CLI did not report", () => {
    const header = join(tempDir, "x.test.h");
    writeFileSync(header, "/* left by an older run */\n");
    expect(TestUtils.readReportedHeader(header, [])).toBe("");
  });

  it("finds no problem when no file describes a header", () => {
    expect(
      TestUtils.unwrittenHeaderProblem("x.test.cnx", [
        join(tempDir, "x.expected.h"),
        join(tempDir, "x.test.h"),
      ]),
    ).toBeNull();
  });

  it("names each file that describes the unwritten header", () => {
    const snapshot = join(tempDir, "x.expected.h");
    const generated = join(tempDir, "x.test.h");
    writeFileSync(snapshot, "/* snapshot */\n");
    writeFileSync(generated, "/* generated */\n");
    const problem = TestUtils.unwrittenHeaderProblem("x.test.cnx", [
      snapshot,
      generated,
    ]);
    expect(problem).toContain(
      "no header for x.test.cnx, but x.expected.h and x.test.h describe one",
    );
    expect(problem).toContain(`git rm ${snapshot} ${generated}`);
  });
});

describe("runTest on a fixture whose run writes no header", () => {
  // A `main`-only fixture's run writes `main-only.test.c` and no header. Each
  // test makes the fixture's `.expected.c` with an update run, then leaves
  // the header files an older run would have left.
  let tempDir: string;
  let cnxFile: string;
  const tools: ITools = { gcc: false, matrix };
  const staleHeader =
    "#ifndef STALE_H\n#define STALE_H\nextern int x;\n#endif\n";

  beforeEach(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-no-header-"));
    cnxFile = join(tempDir, "main-only.test.cnx");
    writeFileSync(cnxFile, "// test-c-only\nu32 main() {\n    return 0;\n}\n");
    const snapshot = await TestUtils.runTest(cnxFile, true, tools, tempDir);
    expect(snapshot.passed).toBe(true);
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("passes with no header file beside it", async () => {
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);
    expect(result.passed).toBe(true);
  });

  it("fails on a header snapshot that nothing compares", async () => {
    writeFileSync(join(tempDir, "main-only.expected.h"), staleHeader);
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);
    expect(result.passed).toBe(false);
    expect(result.message).toContain("main-only.expected.h describes one");
  });

  it("fails on a leftover header that matches a stale snapshot", async () => {
    writeFileSync(join(tempDir, "main-only.expected.h"), staleHeader);
    writeFileSync(join(tempDir, "main-only.test.h"), staleHeader);
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);
    expect(result.passed).toBe(false);
    expect(result.message).toContain(
      "main-only.expected.h and main-only.test.h describe one",
    );
  });

  it("fails under --update and keeps the snapshot", async () => {
    const snapshot = join(tempDir, "main-only.expected.h");
    writeFileSync(snapshot, staleHeader);
    const result = await TestUtils.runTest(cnxFile, true, tools, tempDir);
    expect(result.passed).toBe(false);
    expect(existsSync(snapshot)).toBe(true);
  });
});

describe("a dependency's header the run did not write", () => {
  // A helper's generated files are committed and the harness leaves them in
  // place, so a header an older run wrote stands in for one this run no
  // longer writes, and every fixture that includes the helper compiles
  // against it.
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-unwritten-dependency-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("finds no problem for a header the run wrote", () => {
    const header = join(tempDir, "dep.hpp");
    writeFileSync(header, "/* written */\n");
    expect(
      TestUtils.findUnwrittenDependencyHeader(
        [join(tempDir, "dep.cpp")],
        [header],
      ),
    ).toBeNull();
  });

  it("finds no problem for a dependency that writes no header", () => {
    expect(
      TestUtils.findUnwrittenDependencyHeader([join(tempDir, "dep.c")], []),
    ).toBeNull();
  });

  it("leaves the other mode's header to the other mode's run", () => {
    writeFileSync(join(tempDir, "dep.hpp"), "/* the C++ run's */\n");
    expect(
      TestUtils.findUnwrittenDependencyHeader([join(tempDir, "dep.c")], []),
    ).toBeNull();
  });

  it.each([
    ["dep.c", "dep.h"],
    ["dep.cpp", "dep.hpp"],
    ["dep.c", "dep.expected.h"],
    ["dep.cpp", "dep.expected.hpp"],
  ])("names %s's %s when the run wrote no header", (impl, leftover) => {
    writeFileSync(join(tempDir, leftover), "/* left */\n");
    expect(
      TestUtils.findUnwrittenDependencyHeader([join(tempDir, impl)], []),
    ).toContain(`no header for dep.cnx, but ${leftover} describes one`);
  });
});

describe("runTest on a run that writes no header for a dependency", () => {
  // ADR-010: every included file gives the file that includes it something,
  // so it writes a header; including one that gives nothing is E0520. A run
  // that writes a dependency's implementation and no header is therefore the
  // regression this check is for, and only a transpiler that has it can make
  // one. This stand-in is the real transpiler, except that afterwards it puts
  // back whatever dep.h held before the run, and does not report dep.h.
  let tempDir: string;
  let cnxFile: string;
  const tools: ITools = { gcc: false, matrix };

  beforeEach(async () => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-no-dependency-header-"));
    const standIn = join(tempDir, "transpiler-without-dep-header.cjs");
    writeFileSync(
      standIn,
      [
        'const { spawnSync } = require("node:child_process");',
        'const { existsSync, readFileSync, rmSync, writeFileSync } = require("node:fs");',
        'const { dirname, join } = require("node:path");',
        `const real = ${JSON.stringify(TestUtils.ensureTranspilerBundle())};`,
        "const args = process.argv.slice(2);",
        'const header = join(dirname(args[0]), "dep.h");',
        'const before = existsSync(header) ? readFileSync(header, "utf-8") : null;',
        'const run = spawnSync(process.execPath, [real, ...args], { encoding: "utf-8" });',
        "if (before === null) rmSync(header, { force: true });",
        "else writeFileSync(header, before);",
        'const lines = (run.stdout ?? "").split("\\n");',
        "const kept = lines.filter((line) => line.trim() !== header);",
        "const dropped = lines.length - kept.length;",
        'const out = kept.join("\\n").replace(',
        "  /Generated (\\d+) output files:/,",
        "  (_, count) => `Generated ${Number(count) - dropped} output files:`,",
        ");",
        "process.stdout.write(out);",
        'process.stderr.write(run.stderr ?? "");',
        "process.exit(run.status ?? 1);",
      ].join("\n"),
    );
    vi.spyOn(TestUtils, "ensureTranspilerBundle").mockReturnValue(standIn);
    writeFileSync(
      join(tempDir, "dep.cnx"),
      "scope Dep {\n    public u32 limit <- 3;\n}\n",
    );
    cnxFile = join(tempDir, "uses.test.cnx");
    writeFileSync(
      cnxFile,
      '// test-c-only\n#include "dep.cnx"\n\nu32 main() {\n    return 0;\n}\n',
    );
    const snapshot = await TestUtils.runTest(cnxFile, true, tools, tempDir);
    expect(snapshot.passed).toBe(true);
    expect(existsSync(join(tempDir, "dep.c"))).toBe(true);
    expect(existsSync(join(tempDir, "dep.h"))).toBe(false);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("passes with no header file beside the dependency", async () => {
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);
    expect(result.passed).toBe(true);
  });

  it("fails on the dependency's header an older run left", async () => {
    writeFileSync(join(tempDir, "dep.h"), "/* left by an older run */\n");
    const result = await TestUtils.runTest(cnxFile, false, tools, tempDir);
    expect(result.passed).toBe(false);
    expect(result.message).toContain(
      "no header for dep.cnx, but dep.h describes one",
    );
  });
});

describe("TestUtils.parseGeneratedImplPaths", () => {
  // Issue #1314: the harness must learn the output path from the CLI rather than
  // guessing it from the mode it asked for. A stale file on disk answers an
  // existence check just as convincingly as a fresh one, which is how seven dead
  // snapshots stayed green.
  const cppOnlyBlock = [
    "Compiled 2 files",
    "Generated 2 output files:",
    "  /repo/tests/x.test.cpp",
    "  /repo/tests/x.test.hpp",
    "",
  ].join("\n");

  it.each([
    {
      name: "returns the .cpp when C mode auto-detected C++",
      stdout: cppOnlyBlock,
      expected: ["/repo/tests/x.test.cpp"],
    },
    {
      name: "returns the .c for an ordinary C-mode run",
      stdout:
        "Generated 2 output files:\n  /repo/tests/y.test.c\n  /repo/tests/y.test.h\n",
      expected: ["/repo/tests/y.test.c"],
    },
    {
      // The CLI fills outputFiles impl-by-impl across the whole pipeline and
      // appends headers afterwards, so every impl precedes every header. Verified
      // against this branch's CLI: `dep.c, main.test.c, dep.h`. An interleaved
      // `a.c, a.h, b.c` cannot occur, so the parser does not tolerate it.
      name: "returns every implementation file for a multi-file run",
      stdout:
        "Generated 3 output files:\n  /repo/dep.c\n  /repo/main.test.c\n  /repo/dep.h\n",
      expected: ["/repo/dep.c", "/repo/main.test.c"],
    },
    {
      name: "ends the block at the first header line",
      stdout:
        "Generated 3 output files:\n  /repo/a.c\n  /repo/a.h\n  /repo/b.c\n",
      expected: ["/repo/a.c"],
    },
    {
      name: "handles the singular 'output file' wording",
      stdout: "Generated 1 output file:\n  /repo/solo.c\n",
      expected: ["/repo/solo.c"],
    },
    {
      name: "returns nothing when the CLI printed no block",
      stdout: "Compiled 1 files\nCollected 3 symbols\n",
      expected: [],
    },
    {
      // Indented, so it only matches if the block regex loses its `^` anchor.
      // The previous version put the decoy before an unindented header line and
      // passed with or without the anchor -- it tested nothing.
      name: "ignores an indented line that merely mentions the block header",
      stdout:
        "  Generated 1 output file: (nested)\n  /repo/decoy.c\n" +
        "Generated 1 output file:\n  /repo/real.c\n",
      expected: ["/repo/real.c"],
    },
    {
      name: "stops at the first non-output line after the block",
      stdout:
        "Generated 1 output file:\n  /repo/real.c\n\nToolchain requirements:\n  /repo/not-output.c\n",
      expected: ["/repo/real.c"],
    },
  ])("$name", ({ stdout, expected }) => {
    expect(TestUtils.parseGeneratedImplPaths(stdout)).toEqual(expected);
  });
});

describe("runTest on an error fixture that stopped erroring (#1316)", () => {
  // A test-error fixture asserts that a diagnostic fires. Under --update, a
  // fixture that transpiles cleanly had its .expected.error unlinked and was
  // rewritten as a .expected.c, reported as `passed: true`. A change that LOSES
  // a diagnostic is indistinguishable from one that fixes a bug, and the update
  // resolves the ambiguity by discarding the assertion. The next `npm test` is
  // green with nothing left to fail. Restore that branch and this goes red.
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-lost-diagnostic-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("does not report success under --update", async () => {
    const cnxFile = join(tempDir, "lost.test.cnx");
    // #1379: the marker is read now, so a fixture asserting a diagnostic must
    // declare itself one. Without it these reach the "has a .expected.error but
    // does not declare // test-error" branch and never exercise #1316 at all --
    // two of these four were passing on that instead of on what they assert.
    writeFileSync(cnxFile, "// test-error\nu32 testVar;\n");
    writeFileSync(
      join(tempDir, "lost.expected.error"),
      "1:0 E0001 a diagnostic this fixture exists to assert\n",
    );

    const tools: ITools = { gcc: false, matrix };
    const result = await TestUtils.runTest(cnxFile, true, tools, tempDir);

    expect(result.passed).toBe(false);
  });

  it("keeps the .expected.error under --update", async () => {
    const cnxFile = join(tempDir, "lost.test.cnx");
    // #1379: the marker is read now, so a fixture asserting a diagnostic must
    // declare itself one. Without it these reach the "has a .expected.error but
    // does not declare // test-error" branch and never exercise #1316 at all --
    // two of these four were passing on that instead of on what they assert.
    writeFileSync(cnxFile, "// test-error\nu32 testVar;\n");
    const expectedErrorFile = join(tempDir, "lost.expected.error");
    writeFileSync(
      expectedErrorFile,
      "1:0 E0001 a diagnostic this fixture exists to assert\n",
    );

    const tools: ITools = { gcc: false, matrix };
    await TestUtils.runTest(cnxFile, true, tools, tempDir);

    expect(existsSync(expectedErrorFile)).toBe(true);
  });

  it("writes the .expected.c for inspection under --update", async () => {
    // Control for the fix above: the run must fail, but the author who meant to
    // remove the diagnostic still needs to see what the fixture now generates.
    // A fix that simply stopped writing anything would pass the two tests above.
    const cnxFile = join(tempDir, "lost.test.cnx");
    // #1379: the marker is read now, so a fixture asserting a diagnostic must
    // declare itself one. Without it these reach the "has a .expected.error but
    // does not declare // test-error" branch and never exercise #1316 at all --
    // two of these four were passing on that instead of on what they assert.
    writeFileSync(cnxFile, "// test-error\nu32 testVar;\n");
    writeFileSync(
      join(tempDir, "lost.expected.error"),
      "1:0 E0001 a diagnostic this fixture exists to assert\n",
    );

    const tools: ITools = { gcc: false, matrix };
    await TestUtils.runTest(cnxFile, true, tools, tempDir);

    expect(existsSync(join(tempDir, "lost.expected.c"))).toBe(true);
  });

  it("reports the same failure on a second --update run", async () => {
    // Keeping the .expected.error leaves this run's own .test.c/.test.h on disk,
    // so checkForStaleErrorTestArtifacts fires first next time and replaces the
    // message with "stale generated artifacts" -- telling the author to `git rm`
    // files this run just wrote, instead of that a diagnostic went missing.
    // Re-running to confirm a failure is the first thing anyone does.
    const cnxFile = join(tempDir, "lost.test.cnx");
    // #1379: the marker is read now, so a fixture asserting a diagnostic must
    // declare itself one. Without it these reach the "has a .expected.error but
    // does not declare // test-error" branch and never exercise #1316 at all --
    // two of these four were passing on that instead of on what they assert.
    writeFileSync(cnxFile, "// test-error\nu32 testVar;\n");
    writeFileSync(
      join(tempDir, "lost.expected.error"),
      "1:0 E0001 a diagnostic this fixture exists to assert\n",
    );

    const tools: ITools = { gcc: false, matrix };
    const first = await TestUtils.runTest(cnxFile, true, tools, tempDir);
    const second = await TestUtils.runTest(cnxFile, true, tools, tempDir);

    expect(second.passed).toBe(false);
    expect(second.message).toBe(first.message);
    expect(second.message).not.toContain("stale generated artifacts");
  });

  it("still updates the snapshot of a fixture that keeps erroring", async () => {
    // Negative control: --update must stay useful for a fixture whose diagnostic
    // still fires, or the fix above passes by disabling error-snapshot updates.
    const cnxFile = join(tempDir, "kept.test.cnx");
    writeFileSync(
      cnxFile,
      "// test-error\nvoid shiftTooFar() {\n  mut u8 value <- 1;\n  value <- value << 8;\n}\n",
    );
    const expectedErrorFile = join(tempDir, "kept.expected.error");
    writeFileSync(expectedErrorFile, "0:0 stale text to be refreshed\n");

    const tools: ITools = { gcc: false, matrix };
    const result = await TestUtils.runTest(cnxFile, true, tools, tempDir);

    expect(result.passed).toBe(true);
    expect(result.updated).toBe(true);
    expect(existsSync(expectedErrorFile)).toBe(true);
  });
});

/**
 * The mode of a run decides which language its output is compiled as (#1557).
 *
 * In C mode the harness also looked into the text of a generated `.c`, and took
 * it for C++ when it found something like a cast, a template or a reference.
 * That guess was wrong both ways. The CLI is told `--no-cpp`, so whatever it
 * writes there has to be C, and a compile as C++ hid that it was not. And plain
 * C with `_tmp<N>` in a comment, or with `(a & b)`, was held to C++.
 */
describe("a C run's output is compiled as C, whatever its text looks like", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-c-mode-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  const compile = (source: string, strict: boolean): IValidationResult => {
    const tuFile = join(tempDir, "unit.test.c");
    writeFileSync(tuFile, source);
    return TestUtils.compileTranslationUnit(
      tuFile,
      tempDir,
      tempDir,
      "c",
      TargetToolchain.BUILD_MACHINE,
      strict,
    );
  };

  it.each([true, false])(
    "fails when a header it includes is not C (strict: %s)",
    (strict) => {
      writeFileSync(
        join(tempDir, "level.h"),
        "static inline int level(void) { return static_cast<int>(3); }\n",
      );
      const result = compile(
        '#include "level.h"\nint main(void) { return level() - 3; }\n',
        strict,
      );
      expect(result.valid).toBe(false);
      expect(result.message).toContain("static_cast");
    },
  );

  it.each([
    ["a comment that reads like a template", "/* kept in _tmp<N> */\n", "1"],
    ["a bitwise and that reads like a reference", "", "(mask & bits)"],
  ])("passes plain C that C++ rejects, with %s", (_what, comment, value) => {
    // No C++: it converts no `void *` by itself
    const result = compile(
      `${comment}#include <stdlib.h>
int main(void) {
    int mask = 3;
    int bits = 5;
    int *cell = malloc(sizeof *cell);
    int wrong = cell == NULL || ${value} != 1 || mask > bits;
    free(cell);
    return wrong;
}
`,
      true,
    );
    expect(result).toEqual({ valid: true });
  });
});

/**
 * GCC by itself reads a later standard than the one that generated code is
 * written to, and its own extensions with it. A compile like that passes code
 * that a C99 or a C++14 compiler refuses.
 */
describe("a run's output is compiled to the standard of its language", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-standard-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  const compile = (mode: TTestMode, source: string): IValidationResult => {
    const tuFile = join(tempDir, `unit.test.${mode}`);
    writeFileSync(tuFile, source);
    return TestUtils.compileTranslationUnit(
      tuFile,
      tempDir,
      tempDir,
      mode,
      TargetToolchain.BUILD_MACHINE,
      false,
    );
  };

  it.each([
    ["c", { compiler: "gcc", stdFlag: "-std=c99" }],
    ["cpp", { compiler: "g++", stdFlag: "-std=c++14" }],
  ] as const)("has one compiler and one standard for %s", (mode, config) => {
    expect(TestUtils.getCompilerConfig(mode)).toEqual(config);
  });

  // The compiler's own macros say what it was told to read
  it.each([
    ["c", "__STDC_VERSION__ != 199901L"],
    ["cpp", "__cplusplus != 201402L"],
  ] as const)(
    "compiles a .%s file with it, and without extensions",
    (mode, differs) => {
      const result = compile(
        mode,
        `#if ${differs} || !defined(__STRICT_ANSI__)
#error "not the standard of the language"
#endif
int unit;
`,
      );
      expect(result).toEqual({ valid: true });
    },
  );

  // #1610: the flag for it goes to `g++` alone
  it("refuses C++ that writes a null pointer as 0", () => {
    const result = compile("cpp", "int *cell = 0;\n");
    expect(result.valid).toBe(false);
    expect(result.message).toContain("zero-as-null-pointer-constant");
  });

  // A program is built once more to run it, and returns what it was built as
  it("builds the program that it runs with it too", async () => {
    writeFileSync(
      join(tempDir, "standard.h"),
      `#include <stdint.h>
#if defined(__STRICT_ANSI__) && (__STDC_VERSION__ == 199901L || __cplusplus == 201402L)
static inline uint32_t differs(void) { return 0U; }
#else
static inline uint32_t differs(void) { return 1U; }
#endif
`,
    );
    const cnxFile = join(tempDir, "asks.test.cnx");
    writeFileSync(
      cnxFile,
      `#pragma target host
// test-execution
#include "standard.h"
u32 main() {
    u32 result <- differs();
    return result;
}
`,
    );
    const result = await TestUtils.runTest(
      cnxFile,
      true,
      { gcc: true, matrix },
      SourceModule.rootDir,
    );
    expect(result.passed, result.message).toBe(true);
  }, 60000);
});

describe("no-warnings check honours the harness mode (#1557)", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-1557-nw-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  it("compiles a C++-only translation unit as C++ in cpp mode", () => {
    const tuFile = join(tempDir, "overload.test.cpp");
    writeFileSync(
      tuFile,
      "int twice(int value) { return value * 2; }\n" +
        "long twice(long value) { return value * 2L; }\n" +
        "int main(void) { return twice(1) == 2 ? 0 : 1; }\n",
    );

    const result: IValidationResult = TestUtils.compileTranslationUnit(
      tuFile,
      dirname(tuFile),
      tempDir,
      "cpp",
      TargetToolchain.BUILD_MACHINE,
      true,
    );

    expect(result.valid).toBe(true);
  });

  it("still reports a genuine C++ warning in cpp mode", () => {
    // Negative control: the check above must not pass by compiling nothing.
    //
    // It asserts the MESSAGE, not just `valid === false`. Before the fix this
    // compile failed for an unrelated reason -- `gcc` rejecting `-std=c99` for a
    // C++ file -- so a bare `valid === false` passed while nothing was being
    // warning-checked, which is the #1143 shape this issue is one more case of.
    //
    const tuFile = join(tempDir, "warns.test.cpp");
    writeFileSync(
      tuFile,
      "int helper(int used, int ignored) { return used; }\n" +
        "int main(void) { return helper(0, 1); }\n",
    );

    const result: IValidationResult = TestUtils.compileTranslationUnit(
      tuFile,
      dirname(tuFile),
      tempDir,
      "cpp",
      TargetToolchain.BUILD_MACHINE,
      true,
    );

    expect(result.valid).toBe(false);
    expect(result.message).toContain("unused parameter");
    // ...and for THIS reason alone. Before the fix `gcc` was handed the `.cpp`,
    // and `cc1plus` reported the rejected `-std=c99` alongside the real warning
    // -- so asserting only the warning passed while the language was still being
    // re-derived from the file's contents.
    expect(result.message).not.toContain("-std=c99");
  });
});

describe("no-warnings check reports an unused local (#1791)", () => {
  let tempDir: string;

  beforeEach(() => {
    tempDir = mkdtempSync(join(tmpdir(), "cnx-1791-nw-"));
  });

  afterEach(() => {
    rmSync(tempDir, { recursive: true, force: true });
  });

  const compile = (strict: boolean): IValidationResult => {
    const tuFile = join(tempDir, "unused.test.c");
    writeFileSync(
      tuFile,
      "int main(void) {\n    const int width = 32;\n    return 0;\n}\n",
    );
    return TestUtils.compileTranslationUnit(
      tuFile,
      dirname(tuFile),
      tempDir,
      "c",
      TargetToolchain.BUILD_MACHINE,
      strict,
    );
  };

  it("fails a test-no-warnings fixture that declares a local it never reads", () => {
    const result = compile(true);

    expect(result.valid).toBe(false);
    expect(result.message).toContain("unused variable");
  });

  it("leaves the same unit valid when the fixture is not test-no-warnings", () => {
    expect(compile(false).valid).toBe(true);
  });
});
