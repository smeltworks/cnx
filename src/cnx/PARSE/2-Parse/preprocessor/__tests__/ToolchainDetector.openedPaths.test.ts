/**
 * Whether a compiler takes gcc's flag to list a header as the path it opened.
 * Taking a failure for a rejection leaves the flag out for a gcc that needs
 * it, and a missing include that climbs to a real file is then read as found.
 * So only a compiler's own words for a rejection count as one: a line that
 * holds the flag may be the command a wrapper printed before it failed.
 *
 * Each compiler here is a script, run for real, so what a killed process gives
 * is what the system gives.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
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
    vi.unstubAllEnvs();
    rmSync(dir, { recursive: true, force: true });
  });

  /** The answer of a compiler that does `line`, or of none when there is no line */
  function answerOf(line: string | null): readonly string[] | null {
    if (line !== null) {
      writeFileSync(cpp, `#!/bin/sh\n${line}\n`);
      chmodSync(cpp, 0o755);
    }
    return ToolchainDetector.openedPathFlags(
      {
        name: "gcc",
        cc: cpp,
        cxx: cpp,
        cpp,
        isCrossCompiler: false,
      },
      null,
    );
  }

  it("is the flag for a compiler that takes it", () => {
    expect(answerOf("exit 0")).toEqual([FLAG]);
  });

  it.each([
    {
      compiler: "clang, in clang 18's words",
      line: `echo "clang-18: error: unknown argument: '$1'" >&2; exit 1`,
    },
    {
      compiler: "clang that suggests another flag",
      line: `echo "clang: error: unknown argument '$1'; did you mean '-fno-x'?" >&2; exit 1`,
    },
    {
      // gcc has the flag since 4.8
      compiler: "gcc 4.5",
      line: `echo 'cc1: error: unrecognized command line option "'"$1"'"' >&2; exit 1`,
    },
    {
      compiler: "gcc 4.7",
      line: `echo "gcc: error: unrecognized command line option '$1'" >&2; exit 1`,
    },
    {
      // The words of gcc 10 and later for a flag they do not have
      compiler: "gcc built without it",
      line: `echo "gcc: error: unrecognized command-line option '$1'" >&2; exit 1`,
    },
    {
      compiler: "clang whose command is printed",
      line: `echo "+ clang $*" >&2; echo "clang: error: unknown argument: '$1'" >&2; exit 1`,
    },
  ])("is none for a $compiler, which rejects it", ({ line }) => {
    expect(answerOf(line)).toEqual([]);
  });

  // gcc 13 puts these quotes round the flag in a UTF-8 locale, translated or not
  it("is none for a gcc that rejects it in the user's locale", () => {
    vi.stubEnv("LC_ALL", "en_US.UTF-8");

    expect(
      answerOf(
        [
          `quoted="\u2018$1\u2019"`,
          `if [ "$LC_ALL" = C ]; then quoted="'$1'"; fi`,
          `echo "gcc: error: unrecognized command-line option $quoted" >&2`,
          "exit 1",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it.skipIf(clang === null)("is none for the machine's clang", () => {
    expect(ToolchainDetector.openedPathFlags(clang!, null)).toEqual([]);
  });

  it.each([
    {
      // gcc's own words when the preprocessor it started was killed
      compiler: "fails without naming the flag",
      line: 'echo "gcc: fatal error: Killed signal terminated program cc1" >&2; exit 1',
    },
    {
      compiler: "is killed after it rejected the flag",
      line: `echo "clang: error: unknown argument: '$1'" >&2; kill -KILL $$`,
    },
    {
      // 137 is what a shell gives when the gcc it started was killed
      compiler: "prints a command that is killed",
      line: 'echo "+ gcc $*" >&2; exit 137',
    },
    {
      compiler: "prints it with each word quoted",
      line: `printf " '%s'" gcc "$@" >&2; exit 137`,
    },
    {
      compiler: "names it in an error of its own",
      line: `echo "error: command ['gcc', '$1', '$2'] failed" >&2; exit 1`,
    },
    {
      compiler: "prints its command and rejects another flag",
      line: `echo "+ gcc $*" >&2; echo "gcc: error: unrecognized command-line option '-mother'" >&2; exit 1`,
    },
    { compiler: "is not there", line: null },
  ])("is not known for a compiler that $compiler", ({ line }) => {
    expect(answerOf(line)).toBeNull();
  });
});
