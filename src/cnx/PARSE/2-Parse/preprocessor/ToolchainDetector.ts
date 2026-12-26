/**
 * Toolchain Detector
 * The toolchain of a compiler 1.1 found, and the questions that start it: its
 * version, its search list and a flag it takes or not. Where a compiler is, is
 * 1.1's decision (`CompilerLocation`); this runs only the file it found. The
 * host asks and keeps each answer (`ToolchainProbes`).
 */

import { execFileSync, spawnSync } from "node:child_process";
import type { SpawnSyncReturns } from "node:child_process";
import { basename } from "node:path";
import IToolchain from "./types/IToolchain";
import IFileSystem from "../../../types/IFileSystem";
import type IFoundToolchain from "./types/IFoundToolchain";
import type TCompilerLocation from "../../1-Discover/types/TCompilerLocation";
import CompilerCounterpart from "../../../utils/CompilerCounterpart";
import SearchList from "./SearchList";

/**
 * Detects available C/C++ toolchains
 */
class ToolchainDetector {
  /**
   * gcc's flag to list a header found in a system directory, which every
   * directory searched for an empty file is (`-idirafter`), as the path it
   * opened, `..` and all, rather than the file's own shortest path
   */
  private static readonly KEEP_OPENED_PATHS = "-fno-canonical-system-headers";

  /**
   * How a compiler says it rejects that flag, in English: gcc, with a hyphen
   * since 10 and double quotes in old releases, and clang, with no colon when
   * it suggests another flag. A line that only holds the flag says no such
   * thing: a wrapper may print the command it runs and fail for another reason.
   */
  private static readonly REJECTS_OPENED_PATHS = new RegExp(
    `(?:unrecognized command[- ]line option|unknown argument:?) ['"]${ToolchainDetector.KEEP_OPENED_PATHS}`,
  );

  /**
   * The toolchain at `location`, as 1.1 found it (ADR-010), and, when a bare
   * name is in more than one build tool's folder and so none is chosen, each
   * one. The host builds the toolchain 1.2 chose for the run's headers from
   * it (#1713): the target's own compiler, or the one a project names for a
   * target that names none. No compiler is started to find one.
   */
  static of(location: TCompilerLocation, fs: IFileSystem): IFoundToolchain {
    return {
      toolchain:
        location.kind === "found"
          ? ToolchainDetector.at(location.path, fs)
          : null,
      unchosen: location.kind === "unchosen" ? location.candidates : [],
    };
  }

  /** The toolchain whose C driver is the executable at `cc` */
  private static at(cc: string, fs: IFileSystem): IToolchain {
    // Best-effort C++ driver alongside the C driver (only cpp is used for
    // preprocessing; cxx is derived for completeness).
    const cxxCandidate = CompilerCounterpart.cxxOf(cc);
    const cxx =
      cxxCandidate !== cc && fs.isExecutable(cxxCandidate) ? cxxCandidate : cc;

    return {
      name: basename(cc),
      cc,
      cxx,
      cpp: cc,
      isCrossCompiler: true,
    };
  }

  /** The first line a compiler's `--version` prints, if it runs */
  static versionOf(compiler: string): string | undefined {
    try {
      const result = execFileSync(compiler, ["--version"], {
        encoding: "utf-8",
        stdio: ["pipe", "pipe", "pipe"],
      });

      // Extract first line which usually has version info
      const firstLine = result.split("\n")[0];
      return firstLine?.trim();
    } catch {
      return undefined;
    }
  }

  /**
   * Get default include paths for a toolchain
   */
  static getDefaultIncludePaths(toolchain: IToolchain): string[] {
    // Ask the compiler for its default include paths: it prints them to stderr
    // while preprocessing an empty input.
    const result = ToolchainDetector.onEmptyInput(toolchain.cc, [
      ...(toolchain.flags ?? []),
      "-E",
      "-Wp,-v",
      "-",
    ]);
    if (result.error || result.status !== 0) {
      return [];
    }

    return [...SearchList.of(result.stderr).angled];
  }

  /**
   * The flags that make a compiler list a header as the path it opened: gcc's,
   * or none for a compiler that rejects it (clang), which lists the path so
   * already. Null when the compiler did not say: it failed without saying that
   * it rejects the flag, or the system killed it. A rejection in words not known
   * here is null too, which costs only time: the header is read without the flag
   * either way, but the compiler is asked again. It runs in `directory`, or in
   * this process's own for null.
   */
  static openedPathFlags(
    toolchain: IToolchain,
    directory: string | null,
  ): readonly string[] | null {
    const flag = ToolchainDetector.KEEP_OPENED_PATHS;
    const result = ToolchainDetector.onEmptyInput(
      toolchain.cpp,
      [flag, "-E", "-x", "c", "-"],
      directory,
    );
    if (result.status === 0) return [flag];
    const rejected =
      result.status !== null &&
      ToolchainDetector.REJECTS_OPENED_PATHS.test(result.stderr);
    return rejected ? [] : null;
  }

  /**
   * One run of `compiler` that reads nothing, for what it prints to stderr.
   * gcc translates that, and in a UTF-8 locale it changes its quotes even
   * untranslated; LC_ALL=C keeps both as the callers read them.
   */
  private static onEmptyInput(
    compiler: string,
    args: readonly string[],
    directory: string | null = null,
  ): SpawnSyncReturns<string> {
    return spawnSync(compiler, args, {
      ...(directory === null ? {} : { cwd: directory }),
      input: "",
      encoding: "utf-8",
      env: { ...process.env, LC_ALL: "C" },
    });
  }
}

export default ToolchainDetector;
