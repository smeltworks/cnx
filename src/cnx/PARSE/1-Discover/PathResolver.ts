/**
 * PathResolver
 * Handles path calculations for output files.
 *
 * Consolidates path resolution logic used by Transpiler and CleanCommand,
 * including directory structure preservation.
 */

import { join, basename, dirname, resolve } from "node:path";

import IDiscoveredFile from "./types/IDiscoveredFile";
import type TSourceExtension from "../../types/TSourceExtension";
import type THeaderExtension from "../../types/THeaderExtension";
import IFileSystem from "../../types/IFileSystem";
import CnxSourcePath from "../../utils/CnxSourcePath";
import IncludePath from "../../utils/IncludePath";
import PathWithin from "../../utils/PathWithin";

/**
 * Configuration for PathResolver
 */
interface IPathResolverConfig {
  /** Input files or directories */
  inputs: string[];
  /** Output directory for generated code */
  outDir: string;
  /** Optional separate output directory for headers */
  headerOutDir?: string;
  /**
   * Issue #1547: the base that a discovered file's path is made relative to
   * when it falls outside every input directory. Derived by
   * `Transpiler.determineProjectRoot()` -- the nearest directory holding a
   * project marker, `cnx.config.json` among them, so it lands on the
   * directory cosmiconfig found -- never read from the process. Absent means "no stable base", and the header is placed by
   * basename rather than against a base that would vary per run.
   */
  projectRoot?: string;
  /**
   * #2861: the person running cnx named `outDir`, where a symbolic link is
   * theirs and is followed. Missing means the project's files or a default
   * named it, and the project's tree holds it.
   */
  outDirNamedByUser?: boolean;
  /** #2861: as `outDirNamedByUser`, of `headerOutDir` */
  headerOutDirNamedByUser?: boolean;
}

/**
 * Resolves output paths for transpiled files
 */
class PathResolver {
  private readonly config: IPathResolverConfig;
  private readonly fs: IFileSystem;

  constructor(config: IPathResolverConfig, fs: IFileSystem) {
    this.config = config;
    this.fs = fs;
  }

  /**
   * Get relative path from any input directory for a file.
   * Returns the relative path (e.g., "Display/Utils.cnx") or null if the file
   * is not under any input directory.
   *
   * This is the core utility used by getOutputPath and getHeaderOutputPath
   * for directory structure preservation.
   */
  getRelativePathFromInputs(filePath: string): string | null {
    for (const input of this.config.inputs) {
      const resolvedInput = resolve(input);

      // Skip if input is a file (not a directory) - can't preserve structure
      if (this.fs.exists(resolvedInput) && this.fs.isFile(resolvedInput)) {
        continue;
      }

      const relativePath = PathWithin.tail(resolvedInput, filePath);

      // Check if file is under this input directory
      if (relativePath) {
        return relativePath;
      }
    }

    return null;
  }

  /**
   * Get output path for a transpiled file (.c or .cpp)
   *
   * Issue #1319: takes the run's source extension rather than its mode. Naming
   * an output file is a decision, and `data/` is the earliest layer -- it is
   * told the answer rather than deriving one, which is what let the mode-to-
   * extension decision collapse to a single owner.
   *
   * @param file - The discovered file to get output path for
   * @param ext - The run's source extension (".c" or ".cpp")
   * @returns The full output path
   */
  getOutputPath(file: IDiscoveredFile, ext: TSourceExtension): string {
    const relativePath = this.getRelativePathFromInputs(file.path);
    if (relativePath) {
      // File is under an input directory - preserve structure
      const outputRelative = CnxSourcePath.withExtension(relativePath, ext);
      return join(this.config.outDir, outputRelative);
    }

    // Fallback: output next to the source file (not in outDir)
    // This handles included files that aren't under any input directory
    const outputName = CnxSourcePath.withExtension(basename(file.path), ext);
    return join(dirname(file.path), outputName);
  }

  /**
   * Get output path for a header file (.h or .hpp)
   * Uses headerOutDir if specified, otherwise falls back to outDir
   *
   * Issue #1319: takes the run's header extension rather than its mode. This
   * parameter previously defaulted to `false`, so a caller that forgot it got
   * `.h` in a C++ run with nothing reporting the mismatch -- while the sibling
   * `getOutputPath` required the same fact.
   *
   * @param file - The discovered file to get header path for
   * @param ext - The run's header extension (".h" or ".hpp", Issue #933)
   * @returns The full header output path
   */
  getHeaderOutputPath(file: IDiscoveredFile, ext: THeaderExtension): string {
    return this.headerPathFor(file.path, ext);
  }

  /**
   * Issue #1467: the path an `#include` must name to reach the header this
   * resolver will write for `cnxPath`, relative to the header output root.
   *
   * This is the single answer to "which header does this include resolve to?".
   * It is DERIVED from `headerPathFor` -- the same calculation that decides
   * where the header is written -- because those two facts were computed
   * independently before, and a derivation that merely agrees is a latent
   * divergence. Nothing downstream may re-derive it from the author's
   * spelling: a bare `<utils.cnx>` and a nested header are both legal, and
   * only this method knows they go together.
   *
   * Returns null when the header lands outside the header output root, where
   * no path relative to that root can name it and `-I <header-out>` cannot
   * work regardless. The caller keeps the author's spelling there.
   */
  getHeaderIncludePath(cnxPath: string, ext: THeaderExtension): string | null {
    const header = this.headerPathFor(cnxPath, ext);
    if (!PathWithin.tail(this.headerRoot(), header)) return null;
    // POSIX separators: this becomes the text inside `#include <...>`, which
    // is not a filesystem path in the generated C.
    return IncludePath.relative(this.headerRoot(), header);
  }

  /**
   * #2104: the header output root. Only a missing headerOutDir falls back to
   * outDir; `""` is the cwd. The one answer, so a header and the `#include`
   * naming it are always measured from the same root.
   */
  headerRoot(): string {
    return this.config.headerOutDir ?? this.config.outDir;
  }

  /**
   * Issue #1467: where the header for `cnxPath` goes. Pure -- it creates no
   * directories, so `getHeaderIncludePath` can ask the question without the
   * side effect that answering it used to carry. #2272: and so 1.1 can spell a
   * quoted include relative to the file that writes it.
   */
  headerPathFor(cnxPath: string, ext: THeaderExtension): string {
    const headerDir = this.headerRoot();

    const relativePath = this.getRelativePathFromInputs(cnxPath);
    if (relativePath) {
      // File is under an input directory - preserve structure
      return join(headerDir, CnxSourcePath.withExtension(relativePath, ext));
    }

    // Issue #489: a file outside every input directory still has to land
    // somewhere under an explicit headerOutDir, keeping its directory structure.
    //
    // Issue #1547: that structure is measured from the PROJECT ROOT, not from
    // `process.cwd()`. Anchoring headerOutDir alone fixed only the header root;
    // the subpath built inside it was still derived from wherever the shell
    // happened to be, so a sideways or upward `#include` -- any file not under
    // the entry's own directory -- wrote its header to a different place per
    // run, and `getHeaderIncludePath` derives from this method, so the
    // `#include` emitted into the generated .c moved with it. Two runs of the
    // same project differed only by CWD and both exited 0.
    //
    // With no project root the CWD remains the base, and that is not a
    // leftover: no project root means no config file was found, so an explicit
    // headerOutDir can only have come from `--header-out` -- a path typed at
    // the shell, which the CWD is the correct base for. Issue #1467 pins that
    // layout (a shared tree inside the CWD nests its header).
    if (this.config.headerOutDir !== undefined) {
      const base = this.config.projectRoot ?? process.cwd();
      const relativeFromBase = PathWithin.tail(base, cnxPath);

      // Only keep the structure when the file really is under the base.
      if (relativeFromBase) {
        return join(
          this.config.headerOutDir,
          CnxSourcePath.withExtension(relativeFromBase, ext),
        );
      }

      // File outside the base: place by basename.
      return join(
        this.config.headerOutDir,
        CnxSourcePath.withExtension(basename(cnxPath), ext),
      );
    }

    // Fallback: output next to the source file (no headerDir specified)
    // This handles included files that aren't under any input directory
    return join(
      dirname(cnxPath),
      CnxSourcePath.withExtension(basename(cnxPath), ext),
    );
  }

  /**
   * #2861: the tree the `.c`/`.cpp` at `output`, placed here for the source at
   * `cnxPath`, belongs to. 3.1 follows no symbolic link out of it.
   */
  sourceTree(cnxPath: string, output: string): string {
    return this.treeOf(cnxPath, output, {
      directory: this.config.outDir,
      namedByUser: this.config.outDirNamedByUser === true,
    });
  }

  /** #2861: as `sourceTree`, for the `.h`/`.hpp` at `output` */
  headerTree(cnxPath: string, output: string): string {
    return this.treeOf(
      cnxPath,
      output,
      this.config.headerOutDir === undefined
        ? {
            directory: this.config.outDir,
            namedByUser: this.config.outDirNamedByUser === true,
          }
        : {
            directory: this.config.headerOutDir,
            namedByUser: this.config.headerOutDirNamedByUser === true,
          },
    );
  }

  /**
   * #2861: who named the directory an output is in decides its tree.
   *
   * - Beside its source: that directory, where the run read the source. Which
   *   trees a run writes into is not decided here.
   * - Under an output directory the person running cnx named: that directory.
   *   A link at it is theirs.
   * - Under one the project's files or a default named: the project, when it
   *   holds the directory, so a link the repository placed on the way is
   *   examined. A directory outside the project is its own tree.
   */
  private treeOf(
    cnxPath: string,
    output: string,
    root: { directory: string; namedByUser: boolean },
  ): string {
    const directory = dirname(resolve(output));
    if (directory === dirname(resolve(cnxPath))) return directory;
    const named = resolve(root.directory);
    if (root.namedByUser) return named;
    const project = resolve(this.config.projectRoot ?? this.config.inputs[0]);
    return PathWithin.tail(project, named) === null ? named : project;
  }
}

export default PathResolver;
