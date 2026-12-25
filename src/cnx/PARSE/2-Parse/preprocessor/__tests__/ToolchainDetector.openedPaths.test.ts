/**
 * Whether a compiler takes gcc's flag to list a header as the path it opened.
 * Taking a failure for a rejection leaves the flag out for a gcc that needs
 * it, and a missing include that climbs to a real file is then read as found.
 *
 * Each compiler here is a script, run for real, so what a killed process gives
 * is what the system gives.
 */
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { chmodSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import ToolchainDetector from "../ToolchainDetector";
import TestToolchain from "./testToolchain";

const FLAG = "-fno-canonical-system-headers";
const clang = TestToolchain.clang();

describe("ToolchainDetector.openedPathFlags", () => {
  let dir: string;
  let cpp: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-opened-paths-"));
    cpp = join(dir, "gcc");
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  /** The answer of a compiler that does `line`, or of none when there is no line */
  function answerOf(line: string | null): readonly string[] | null {
    if (line !== null) {
      writeFileSync(cpp, `#!/bin/sh\n${line}\n`);
      chmodSync(cpp, 0o755);
    }
    return ToolchainDetector.openedPathFlags({
      name: "gcc",
      cc: cpp,
      cxx: cpp,
      cpp,
      isCrossCompiler: false,
    });
  }

  it("is the flag for a compiler that takes it", () => {
    expect(answerOf("exit 0")).toEqual([FLAG]);
  });

  // The message is clang 18's, verbatim
  it("is none for a compiler that rejects it", () => {
    expect(
      answerOf(`echo "clang-18: error: unknown argument: '$1'" >&2; exit 1`),
    ).toEqual([]);
  });

  it.skipIf(clang === null)("is none for the machine's clang", () => {
    expect(ToolchainDetector.openedPathFlags(clang!)).toEqual([]);
  });

  it.each([
    {
      // gcc's own words when the preprocessor it started was killed
      compiler: "fails without naming the flag",
      line: 'echo "gcc: fatal error: Killed signal terminated program cc1" >&2; exit 1',
    },
    {
      // A wrapper that prints the command it runs
      compiler: "is killed after it named the flag",
      line: 'echo "$*" >&2; kill -KILL $$',
    },
    { compiler: "is not there", line: null },
  ])("is not known for a compiler that $compiler", ({ line }) => {
    expect(answerOf(line)).toBeNull();
  });
});
