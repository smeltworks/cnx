import { dirname, join, resolve } from "node:path";

import IncludeDiscovery from "./IncludeDiscovery";
import PathResolver from "./PathResolver";
import CompileCommandsReader from "./preprocessor/CompileCommandsReader";
import JsonPositions from "./preprocessor/JsonPositions";
import type TCompileDatabase from "./preprocessor/types/TCompileDatabase";
import CodedErrorText from "../../utils/CodedErrorText";
import type IFileSystem from "../../types/IFileSystem";
import type ITranspileError from "../../types/ITranspileError";
import type IRunAnchor from "./types/IRunAnchor";
import type ITranspilerConfig from "../../types/ITranspilerConfig";

/** The configuration an anchor is decided from. */
type TAnchorSettings = Pick<
  Required<ITranspilerConfig>,
  "includeDirs" | "defines" | "outDir"
> &
  // #2104: unset is outDir; "" is the cwd.
  Pick<
    ITranspilerConfig,
    | "headerOutDir"
    | "compileCommands"
    // #2861: unset is named by the project
    | "outDirNamedByUser"
    | "headerOutDirNamedByUser"
    | "projectPlaces"
    | "entryOutput"
  >;

/** The database a run reads, and what its anchor takes from it */
type TSettledDatabase = Pick<
  IRunAnchor,
  | "includeDirs"
  | "defines"
  | "compiler"
  | "charFlag"
  | "compileCommands"
  | "compileDatabase"
  | "databaseError"
>;

/**
 * Where a run is anchored (#1719): the one decision of everything that follows
 * from the location of the run's own root.
 *
 * #1444: this was four private methods of `Transpiler`, which anchored at
 * construction (to find the cache's project root) and again at the start of
 * every run's discovery. Both now ask this.
 */
class RunAnchor {
  /**
   * Anchor a run at `anchorPath`.
   *
   * Adopt the compiler's own view from the project's compile_commands.json, if
   * present. Every build system (CMake, PlatformIO, Meson, Zephyr, bear-wrapped
   * Make) emits this database; reading it — rather than mirroring framework
   * include paths in cnx.config.json — lets cnx resolve external headers
   * exactly as the compiler will, which is the same reason clangd reads it.
   * The include paths + defines + compiler are the contract every build system
   * converges on. (Issue #985 external-symbol recovery; unblocks ADR-062.)
   *
   * `previous` is kept for what the move does not change: the same anchor
   * under the same project root, with the database it read unchanged, is the
   * same answer, and the same database needs no second read. A database
   * written, created or removed since is read again: a long-lived run (an
   * editor's) reads the build as it is now. The
   * root is walked again on every run, as discovery's tiers are: a marker
   * created or renamed between runs moves it (#2221 review: a reuse keyed on
   * the path alone kept the root from before a config's rename). The compiler it
   * names reads the headers only of a target that names none (#1713, owner
   * ruling 2026-10-16: the target's own compiler reads its headers).
   */
  static at(
    anchorPath: string,
    previous: IRunAnchor | null,
    settings: TAnchorSettings,
    fs: IFileSystem,
  ): IRunAnchor {
    const path = resolve(anchorPath);
    const projectRoot = RunAnchor.projectRootFrom(anchorPath, fs);
    const databaseStamp = RunAnchor._databaseStamp(
      RunAnchor._databasePath(projectRoot, settings),
      fs,
    );
    const unchanged =
      previous !== null &&
      previous.projectRoot === projectRoot &&
      previous.databaseStamp === databaseStamp;
    if (unchanged && previous.path === path) return previous;
    const settled = unchanged
      ? previous
      : RunAnchor._compileDatabaseAt(projectRoot, settings, fs);
    const directory = dirname(path);
    return {
      path,
      directory,
      projectRoot,
      includeDirs: settled.includeDirs,
      defines: settled.defines,
      compiler: settled.compiler,
      charFlag: settled.charFlag,
      compileCommands: settled.compileCommands,
      compileDatabase: settled.compileDatabase,
      databaseError: settled.databaseError,
      databaseStamp,
      // Issue #586: path resolution for output files
      pathResolver: new PathResolver(
        {
          inputs: [directory],
          outDir: settings.outDir,
          outDirNamedByUser: settings.outDirNamedByUser,
          headerOutDir: settings.headerOutDir,
          headerOutDirNamedByUser: settings.headerOutDirNamedByUser,
          projectPlaces: settings.projectPlaces,
          entryOutput:
            settings.entryOutput === undefined
              ? undefined
              : { entry: path, file: settings.entryOutput },
          // Issue #1547: the stable base for files outside the entry's
          // directory. Same value `_guardIdentity` already measures
          // include-guard identity against, so a file's guard and its header
          // path can no longer disagree about where it sits purely because the
          // shell moved.
          projectRoot,
        },
        fs,
      ),
    };
  }

  /**
   * What `projectRoot`'s compile_commands.json contributes: its include search
   * paths after the caller's (so both preprocessing and include-tree resolution
   * see what the compiler sees), its defines beneath the caller's, which win on
   * conflict, the compiler it names, and the plain-char signedness flag it names
   * (last write across entries), which #1542's probe of that compiler needs
   * to measure the build the database describes rather than the machine's default.
   */
  private static _compileDatabaseAt(
    projectRoot: string | undefined,
    settings: TAnchorSettings,
    fs: IFileSystem,
  ): TSettledDatabase {
    const path = RunAnchor._databasePath(projectRoot, settings);
    const read: TCompileDatabase =
      path === null ? { kind: "absent" } : CompileCommandsReader.load(path, fs);
    const db = read.kind === "read" ? read.result : null;
    const includeDirs = [...settings.includeDirs];
    const seen = new Set(includeDirs);
    for (const path of db?.includePaths ?? []) {
      if (!seen.has(path)) {
        seen.add(path);
        includeDirs.push(path);
      }
    }
    return {
      includeDirs,
      defines: { ...db?.defines, ...settings.defines },
      compiler: db?.compiler ?? null,
      charFlag: db?.charFlag ?? null,
      compileCommands: db?.commands ?? [],
      compileDatabase: read.kind === "read" ? path : null,
      databaseError: RunAnchor._databaseError(path, read, settings, fs),
    };
  }

  /**
   * ADR-010, E0973: what stops a run at its compile database: one the
   * config names that is not there, or whose name is not a path, and one
   * that cannot be used, at the line and column where it goes wrong
   */
  private static _databaseError(
    path: string | null,
    read: TCompileDatabase,
    settings: TAnchorSettings,
    fs: IFileSystem,
  ): ITranspileError | null {
    const configured = settings.compileCommands;
    if (read.kind === "unusable" && path !== null) {
      return {
        sourcePath: path,
        line: read.line,
        column: read.column,
        message: CodedErrorText.of(
          "E0973",
          `this compile database cannot be used: ${read.what}`,
        ),
        helpText:
          "cnx reads every file a compile database lists, so a database it cannot read whole stops the run (ADR-010). Correct it here, or have the build write it again.",
        severity: "error",
      };
    }
    if (configured === undefined || read.kind !== "absent") return null;
    return {
      sourcePath: configured.namedIn,
      ...RunAnchor._keySite(configured.namedIn, fs),
      message: CodedErrorText.of(
        "E0973",
        configured.path === null
          ? `'compileCommands' is ${configured.written}, which is not a path to a compile database`
          : `'compileCommands' names the compile database ${configured.written}, which is not there`,
      ),
      helpText:
        'Name the build\'s compile_commands.json as a path from the project root, such as "compileCommands": "build/compile_commands.json", or remove the line to read the one at the project root (ADR-010).',
      severity: "error",
    };
  }

  /** Where `config` writes its `compileCommands` key; its first line when it cannot be read */
  private static _keySite(
    config: string,
    fs: IFileSystem,
  ): { line: number; column: number } {
    let text = "";
    try {
      text = fs.readFile(config);
    } catch {
      return { line: 1, column: 0 };
    }
    const offset = text.indexOf('"compileCommands"');
    return offset < 0
      ? { line: 1, column: 0 }
      : JsonPositions.lineAndColumn(text, offset);
  }

  /**
   * The compile database a run reads: the one the config names, else the
   * project root's (ADR-010); null with neither, or a configured name that
   * is not a path. The read and its stamp both ask this, so a configured
   * database written since is read again as the root's is.
   */
  private static _databasePath(
    projectRoot: string | undefined,
    settings: TAnchorSettings,
  ): string | null {
    const configured = settings.compileCommands;
    if (configured !== undefined) return configured.path;
    return projectRoot === undefined
      ? null
      : join(projectRoot, "compile_commands.json");
  }

  /**
   * Which database a run reads, and when it was written: two databases
   * written in the same instant are still two
   */
  private static _databaseStamp(path: string | null, fs: IFileSystem): string {
    if (path === null) return "";
    try {
      return `${path}@${fs.stat(path).mtimeMs}`;
    } catch {
      return `${path}@none`;
    }
  }

  /**
   * Determine the project root by walking up from a run's anchor looking for
   * project markers. Returns undefined if no project root can be established,
   * which disables caching to avoid polluting the filesystem with .cnx directories.
   * `--clean`, which starts no run, asks it too (#2861).
   */
  static projectRootFrom(
    anchorPath: string,
    fs: IFileSystem,
  ): string | undefined {
    // Start from the anchor: the input, or where a source run's text lives
    if (!anchorPath) {
      return undefined;
    }

    const resolvedInput = resolve(anchorPath);
    let startDir: string;

    // Determine starting directory based on whether input exists
    if (fs.exists(resolvedInput)) {
      // Input exists - use its directory if file, or itself if directory
      startDir = fs.isFile(resolvedInput)
        ? dirname(resolvedInput)
        : resolvedInput;
    } else {
      // Input doesn't exist - assume it's a file path, use parent directory
      startDir = dirname(resolvedInput);
    }

    // No project root disables caching, so no .cnx directory is left behind.
    return IncludeDiscovery.findProjectRoot(startDir, fs) ?? undefined;
  }
}

export default RunAnchor;
