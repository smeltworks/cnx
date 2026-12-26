import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync, realpathSync } from "node:fs";
import { dirname, join } from "node:path";

import ToolProcess from "../utils/ToolProcess";
import ContentHash from "./ContentHash";

/** Where a distribution's cppcheck package installs its addons */
const DISTRO_ADDON_DIRS = [
  "/usr/lib/x86_64-linux-gnu/cppcheck/addons",
  "/usr/lib/aarch64-linux-gnu/cppcheck/addons",
  "/usr/share/cppcheck/addons",
  "/usr/lib/cppcheck/addons",
];

/** Files cppcheck looks for beside itself and in the working directory first */
const LOOSE_FILES = ["cppcheck.cfg", "std.cfg", "misra.py", "runaddon.py"];

/** The installed cppcheck: where its files are, and what they contain. */
class CppcheckInstall {
  /**
   * Where the `cppcheck` on PATH keeps its addons: beside its own install
   * prefix first, so a source build ahead of a distribution package is the one
   * inspected -- the same one `--addon=misra` loads -- then the distributions'
   */
  static addonDirs(): string[] {
    const binary = CppcheckInstall.programPath("cppcheck");
    // No cppcheck on PATH: the addon is then found nowhere, which is reported
    if (binary === null) return [...DISTRO_ADDON_DIRS];
    const prefix = dirname(dirname(binary));
    return [
      join(prefix, "share", "cppcheck", "addons"),
      join(prefix, "share", "Cppcheck", "addons"),
      join(prefix, "lib", "cppcheck", "addons"),
      ...DISTRO_ADDON_DIRS,
    ];
  }

  /**
   * A hash of everything installed that decides what cppcheck and its addons
   * report: the program, its version, its addons and library configuration in
   * every place it may keep them, and the Python that runs the addons. Null
   * when one of them cannot be found or read.
   *
   * @param workingDir - where cppcheck runs, since it looks there first
   */
  static fingerprint(workingDir: string): string | null {
    const cppcheck = CppcheckInstall.programPath("cppcheck");
    const python = CppcheckInstall.programPath("python3");
    if (cppcheck === null || python === null) return null;
    try {
      const binaryDir = dirname(cppcheck);
      const files = [
        cppcheck,
        python,
        ...[workingDir, binaryDir].flatMap((dir) =>
          LOOSE_FILES.map((name) => join(dir, name)),
        ),
        ...[
          join(binaryDir, "addons"),
          join(binaryDir, "cfg"),
          // An addon directory's parent holds `cfg/` and `platforms/` too
          ...CppcheckInstall.addonDirs().map((dir) => dirname(dir)),
        ].flatMap((dir) => CppcheckInstall.filesUnder(dir)),
      ].filter((file) => existsSync(file));
      return ContentHash.of(
        JSON.stringify([
          CppcheckInstall.versionOf("cppcheck"),
          CppcheckInstall.versionOf("python3"),
          files.map((file) => [file, ContentHash.of(readFileSync(file))]),
        ]),
      );
    } catch {
      return null;
    }
  }

  /** The program a name on PATH runs, or null when there is none. */
  private static programPath(name: string): string | null {
    try {
      return realpathSync(
        execFileSync("which", [name], {
          encoding: "utf-8",
          stdio: "pipe",
        }).trim(),
      );
    } catch {
      return null;
    }
  }

  private static versionOf(name: string): string {
    return execFileSync(name, ["--version"], {
      encoding: "utf-8",
      stdio: "pipe",
      timeout: ToolProcess.TIME_LIMIT,
    });
  }

  /** Every file below `dir`, in a fixed order, but for Python's own cache. */
  private static filesUnder(dir: string): string[] {
    if (!existsSync(dir)) return [];
    return readdirSync(dir, { withFileTypes: true, recursive: true })
      .filter((entry) => !entry.isDirectory())
      .map((entry) => join(entry.parentPath, entry.name))
      .filter((path) => !path.includes("__pycache__"))
      .sort((a, b) => a.localeCompare(b));
  }
}

export default CppcheckInstall;
