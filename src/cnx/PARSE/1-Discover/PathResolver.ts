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
import type IProjectPlaces from "../../types/IProjectPlaces";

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
  /**
   * #2151: the places the project holding `directory` names for its output.
   * Missing means no project's config is read: output is beside its source.
   */
  projectPlaces?: (directory: string) => IProjectPlaces;
}

/**
 * Resolves output paths for transpiled files
 */
class PathResolver {
  private readonly config: IPathResolverConfig;
  private readonly fs: IFileSystem;
  /** #2151: each file's answer to `owns`, decided once */
  private readonly owned = new Map<string, boolean>();
  private ownTrees: readonly string[] | null = null;
  /** #2151: each directory's project, asked once */
  private readonly places = new Map<string, IProjectPlaces>();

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
    if (!this.owns(file.path)) {
      const places = this.placesOf(file.path);
      return PathResolver.named(places.outDir, file.path, ext);
    }
    const relativePath = this.getRelativePathFromInputs(file.path);
    if (relativePath) {
      // File is under an input directory - preserve structure
      const outputRelative = CnxSourcePath.withExtension(relativePath, ext);
      return join(this.config.outDir, outputRelative);
    }

    // A file of the project outside the entry's directory: beside its source
    return PathResolver.beside(file.path, ext);
  }

  /**
   * #2151: whether this cnx file is the run's own: in the entry's directory
   * or in the run's project, by where it really is. A file anywhere else,
   * reached by a path, an include directory or a symbolic link, is another
   * project's. The run generates it for its own target, and writes it where
   * that project puts it (`placesOf`), so the source has one set of generated
   * files whichever project compiled it last.
   */
  owns(cnxPath: string): boolean {
    const path = resolve(cnxPath);
    let owned = this.owned.get(path);
    if (owned === undefined) {
      const real = this.real(path);
      owned = this.trees().some((tree) => PathWithin.tail(tree, real) !== null);
      this.owned.set(path, owned);
    }
    return owned;
  }

  /** The entry's directory and the project, as the directories they really are */
  private trees(): readonly string[] {
    if (this.ownTrees === null) {
      const inputs = this.config.inputs.map((input) => {
        const path = resolve(input);
        return this.fs.exists(path) && this.fs.isFile(path)
          ? dirname(path)
          : path;
      });
      this.ownTrees = [
        ...inputs,
        ...(this.config.projectRoot === undefined
          ? []
          : [resolve(this.config.projectRoot)]),
      ].map((tree) => this.real(tree));
    }
    return this.ownTrees;
  }

  /** Where `path` really is; the path itself when nothing is there */
  private real(path: string): string {
    try {
      return this.fs.realpath?.(path) ?? path;
    } catch {
      return path;
    }
  }

  /**
   * #2151: the places the project holding `cnxPath` names, and that project's
   * root. The run's own for a file it owns.
   */
  placesOf(cnxPath: string): IProjectPlaces {
    const directory = dirname(resolve(cnxPath));
    let places = this.places.get(directory);
    if (places === undefined) {
      places = this.config.projectPlaces?.(directory) ?? { root: undefined };
      this.places.set(directory, places);
    }
    return places;
  }

  /** A file generated beside its cnx source */
  private static beside(cnxPath: string, ext: string): string {
    return PathResolver.named(undefined, cnxPath, ext);
  }

  /** A file generated in `directory` under its source's name; beside it when none */
  private static named(
    directory: string | undefined,
    cnxPath: string,
    ext: string,
  ): string {
    return join(
      directory ?? dirname(cnxPath),
      CnxSourcePath.withExtension(basename(cnxPath), ext),
    );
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
    // #2151: another project's header goes where that project puts it. This
    // run's header directory does not move it.
    if (!this.owns(cnxPath)) {
      const places = this.placesOf(cnxPath);
      return PathResolver.named(
        places.headerOutDir ?? places.outDir,
        cnxPath,
        ext,
      );
    }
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

    // A file of the project outside the entry's directory, with no header
    // directory named: beside its source
    return PathResolver.beside(cnxPath, ext);
  }

  /**
   * #2861: the tree the `.c`/`.cpp` at `output`, placed here for the source at
   * `cnxPath`, belongs to. 3.1 follows no symbolic link out of it.
   */
  sourceTree(cnxPath: string, output: string): string {
    if (!this.owns(cnxPath)) {
      return this.otherTree(cnxPath, output);
    }
    return this.treeOf(cnxPath, output, {
      directory: this.config.outDir,
      namedByUser: this.config.outDirNamedByUser === true,
    });
  }

  /** #2861: as `sourceTree`, for the `.h`/`.hpp` at `output` */
  headerTree(cnxPath: string, output: string): string {
    if (!this.owns(cnxPath)) {
      return this.otherTree(cnxPath, output);
    }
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

  /**
   * #2151: the tree of another project's file: that project, or the source's
   * directory when no project marker is above it. Never a directory its
   * config names outside it (`placedInOwnProject`).
   */
  private otherTree(cnxPath: string, output: string): string {
    const beside = dirname(resolve(cnxPath));
    if (dirname(resolve(output)) === beside) return beside;
    return resolve(this.placesOf(cnxPath).root ?? beside);
  }

  /**
   * #2151: whether `output`, placed for another project's `cnxPath`, is
   * inside that project, by where it really is. A config read from another
   * project names no place outside it for this run.
   */
  placedInOwnProject(cnxPath: string, output: string): boolean {
    const project = this.real(this.otherTree(cnxPath, output));
    return (
      PathWithin.tail(project, this.real(dirname(resolve(output)))) !== null
    );
  }
}

export default PathResolver;
