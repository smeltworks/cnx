/**
 * Toolchain Detector
 * Finds available C/C++ compilers on the system
 */

import { execFileSync, spawnSync } from "node:child_process";
import { basename, delimiter, join } from "node:path";
import IToolchain from "./types/IToolchain";
import IFileSystem from "../../../types/IFileSystem";
import ToolchainFolders from "./ToolchainFolders";
import ToolchainFolderLayouts from "./ToolchainFolderLayouts";
import type IFoundToolchain from "./types/IFoundToolchain";
import type IToolchainLocation from "./types/IToolchainLocation";
import type IToolchainSearch from "./types/IToolchainSearch";
import CompilerCounterpart from "../../../utils/CompilerCounterpart";

/**
 * Detects available C/C++ toolchains
 */
class ToolchainDetector {
  /**
   * The toolchain for an explicit compiler path or executable name (e.g. a
   * target cross-compiler such as xtensa-esp32s3-elf-gcc), and, when a bare
   * name is in more than one build tool's folder and so none is chosen, each
   * one. The host builds the toolchain 1.2 chose for the run's headers from
   * it (#1713): the target's own compiler, or the one a project names for a
   * target that names none. A path and a PATH name resolve by the same test:
   * an executable file, as `fs.isExecutable` answers it.
   */
  static find(
    compiler: string,
    fs: IFileSystem,
    search: IToolchainSearch = ToolchainFolderLayouts.current(),
  ): IFoundToolchain {
    const located = ToolchainDetector.locate(compiler, fs, search);
    return {
      toolchain:
        located.path === null ? null : ToolchainDetector.at(located.path, fs),
      unchosen: located.unchosen,
    };
  }

  /**
   * Where `compiler` is: the path itself, or a bare name on the PATH, or,
   * when the PATH has none, in a build tool's toolchain folder
   * (`ToolchainFolders`). A build tool puts its folder on the PATH for its
   * own build and writes the bare name into the compile database, so cnx
   * looks where the tool would. A name more than one folder holds is
   * found more than once and chosen nowhere: which one the build used is
   * not something cnx can read, so it does not guess.
   */
  private static locate(
    compiler: string,
    fs: IFileSystem,
    search: IToolchainSearch,
  ): IToolchainLocation {
    if (compiler.includes("/")) {
      return {
        path: fs.isExecutable(compiler) ? compiler : null,
        unchosen: [],
      };
    }
    const onPath = ToolchainDetector.findExecutable(compiler, fs);
    if (onPath !== null) return { path: onPath, unchosen: [] };
    const inFolders = ToolchainFolders.find(compiler, fs, search);
    return inFolders.length === 1
      ? { path: inFolders[0].path, unchosen: [] }
      : { path: null, unchosen: inFolders };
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
      version: ToolchainDetector.versionOf(cc),
      isCrossCompiler: true,
    };
  }

  /**
   * Find an executable in PATH, as `which` does, without starting a process.
   * `name` can come from the project being compiled (#1827), so it is only ever
   * joined to a PATH directory: no shell parses a compiler name, and every
   * process this class starts is given an argument array. An empty PATH entry
   * is skipped rather than read as the current directory.
   */
  private static findExecutable(name: string, fs: IFileSystem): string | null {
    for (const dir of (process.env.PATH ?? "").split(delimiter)) {
      if (!dir) continue;
      const candidate = join(dir, name);
      if (fs.isExecutable(candidate)) {
        return candidate;
      }
    }
    return null;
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
    const result = spawnSync(
      toolchain.cc,
      [...(toolchain.flags ?? []), "-E", "-Wp,-v", "-"],
      {
        input: "",
        encoding: "utf-8",
        // gcc translates the banners parsed below; LC_ALL=C keeps them in English.
        env: { ...process.env, LC_ALL: "C" },
      },
    );
    if (result.error || result.status !== 0) {
      return [];
    }

    const paths: string[] = [];
    let inIncludeSection = false;

    for (const line of result.stderr.split("\n")) {
      if (line.includes("#include <...> search starts here:")) {
        inIncludeSection = true;
        continue;
      }
      if (line.includes("End of search list.")) {
        break;
      }
      if (inIncludeSection && line.trim()) {
        paths.push(line.trim());
      }
    }

    return paths;
  }
}

export default ToolchainDetector;
