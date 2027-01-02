/**
 * PathResolver
 * Handles path calculations for output files.
 *
 * The one place an output's path is decided. A run and a clean both read the
 * paths 1.1 names with it.
 */

import { join, basename, dirname, resolve, sep } from "node:path";

import IDiscoveredFile from "./types/IDiscoveredFile";
import IncludeDiscovery from "./IncludeDiscovery";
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
   * `RunAnchor.projectRootFrom()` -- the nearest directory holding a project
   * marker, `cnx.config.json` among them, so it lands on the directory
   * cosmiconfig found -- never read from the process. Absent means the run's
   * own tree is the entry's directory alone.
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
   * #2151: where a run of another project, started at `entry`, writes its
   * files. Missing means no project's config is read: such a run writes
   * beside its entry.
   */
  projectPlaces?: (entry: string) => IProjectPlaces;
  /**
   * #2901: the file the source of `entry`, the run's entry, is written as,
   * when the run names one. The other files keep their own names.
   */
  entryOutput?: { entry: string; file: string };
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
  /** #2151: each directory's project root, found once; null is no project */
  private readonly roots = new Map<string, string | null>();
  /** #2151: the file the run enters each other project at, by that project's root */
  private entries: ReadonlyMap<string, string> = new Map();
  /** #2151: each other project's resolver, by the file it is entered at */
  private readonly others = new Map<string, PathResolver>();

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
    return this.sourcePathFor(file.path, ext);
  }

  /** Where the `.c`/`.cpp` for `cnxPath` goes */
  private sourcePathFor(cnxPath: string, ext: TSourceExtension): string {
    // #2151: another project's file goes where that project's run puts it
    const place = this.placerOf(cnxPath);
    if (place.other !== null) {
      return place.other.sourcePathFor(place.path, ext);
    }
    // #2901: the run names the entry's file, in either language
    const named = this.config.entryOutput;
    if (named !== undefined && resolve(place.path) === resolve(named.entry)) {
      return resolve(named.file);
    }
    const relativePath = this.getRelativePathFromInputs(place.path);
    if (relativePath) {
      // File is under an input directory - preserve structure
      const outputRelative = CnxSourcePath.withExtension(relativePath, ext);
      return join(this.config.outDir, outputRelative);
    }

    // Beside its source: a file of the project outside the entry's
    // directory, and a file in no project, where it really is
    return PathResolver.beside(place.path, ext);
  }

  /**
   * #2151: whether this cnx file is the run's own: in the entry's directory
   * or in the run's project, by where it really is. A file anywhere else is
   * reached by a path, an include directory or a symbolic link. When it is in
   * another project, the run generates it for its own target and writes it
   * where that project's own run does (`other`), so the source has one set of
   * generated files whichever project compiled it last. When it is in no
   * project, nothing else names a place for it, and the run places it.
   */
  owns(cnxPath: string): boolean {
    const path = resolve(cnxPath);
    let owned = this.owned.get(path);
    if (owned === undefined) {
      owned = this.within(path);
      this.owned.set(path, owned);
    }
    return owned;
  }

  /** Whether `path` is in the entry's directory or the run's project, by where it really is */
  private within(path: string): boolean {
    const real = this.real(path);
    return this.trees().some((tree) => PathWithin.tail(tree, real) !== null);
  }

  /**
   * #2151: where `cnxPath` really is. Another project's file is found, and
   * its output placed, from here: a link in the run's project that leads to
   * it names no project.
   */
  private home(cnxPath: string): string {
    return this.real(resolve(cnxPath));
  }

  /** The entry's directory and the project, as the directories they really are */
  private trees(): readonly string[] {
    if (this.ownTrees === null) {
      // Both are whole paths: the run's anchor gives them
      this.ownTrees = [...this.config.inputs, this.project()].map((tree) =>
        this.real(tree),
      );
    }
    return this.ownTrees;
  }

  /**
   * The run's project: the project root, and the entry's directory alone
   * when no project marker is found. The one answer to which files are the
   * run's own (`owns`) and which tree a link is held to (`treeOf`). Never the
   * shell's directory: a run from a directory above a file would make it the
   * run's own, so the same command line replaced a hand-written file from
   * one directory and refused it from another (#1547's defect).
   */
  private project(): string {
    return this.config.projectRoot ?? this.config.inputs[0];
  }

  /**
   * What a header's place under a header directory is measured from: the
   * project root, and the shell's directory when no project marker is found.
   * That is not a leftover: no project root means no config file was found,
   * so a header directory can only have been typed at the shell, and issue
   * #1467 pins that layout (a shared tree inside the shell's directory nests
   * its header). It decides a path inside that directory and nothing about
   * whose a file is (`project`).
   */
  private base(): string {
    return this.config.projectRoot ?? process.cwd();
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
   * #2151: the run's cnx include graph, each file with the files it
   * includes, told when the run has found all of them and before it asks
   * for a path.
   *
   * A project's own run measures each file's place from its entry's
   * directory. This run enters another project at the topmost of that
   * project's files that a file outside it includes, so it places every file
   * of that project where the project's own run from that file does. Two at
   * one depth: the first by its path, so the answer does not depend on the
   * order the files were found in.
   */
  enter(includes: ReadonlyMap<string, readonly string[]>): void {
    // One run's answers do not outlive it: a later run of a kept anchor may
    // find other files, links and project markers
    this.owned.clear();
    this.roots.clear();
    this.others.clear();
    this.ownTrees = null;
    const entries = new Map<string, string>();
    for (const [includer, included] of includes) {
      const from = this.owns(includer) ? null : this.rootOf(includer);
      for (const path of included) {
        if (this.owns(path)) continue;
        const root = this.rootOf(path);
        if (root === null || root === from) continue;
        const entered = this.home(path);
        const current = entries.get(root);
        if (current === undefined || PathResolver.above(entered, current)) {
          entries.set(root, entered);
        }
      }
    }
    this.entries = entries;
  }

  /** Whether `path` is in a directory nearer the root than `other`'s, or first of two as near */
  private static above(path: string, other: string): boolean {
    const depth = (file: string): number => dirname(file).split(sep).length;
    return depth(path) === depth(other)
      ? path < other
      : depth(path) < depth(other);
  }

  /**
   * #2151: the root of the project that holds another project's file, by
   * where the file really is; null when no project marker is above it
   */
  private rootOf(cnxPath: string): string | null {
    const directory = dirname(this.home(cnxPath));
    let root = this.roots.get(directory);
    if (root === undefined) {
      root = IncludeDiscovery.findProjectRoot(directory, this.fs);
      this.roots.set(directory, root);
    }
    return root;
  }

  /**
   * #2151: the resolver of the project that holds `home`, a file that is not
   * the run's own: that project's own run, started at the file this run
   * enters the project at (`enter`). A file no include graph named is its
   * own entry. Null when no project marker is above the file: nothing names
   * a place for it, and it is generated beside its source.
   */
  private other(home: string): PathResolver | null {
    const root = this.rootOf(home);
    if (root === null) return null;
    const entry = this.entries.get(root) ?? home;
    let other = this.others.get(entry);
    if (other === undefined) {
      const places = this.config.projectPlaces?.(entry) ?? {
        outDir: dirname(entry),
      };
      other = new PathResolver(
        {
          inputs: [dirname(entry)],
          outDir: places.outDir,
          headerOutDir: places.headerOutDir,
          entryOutput:
            places.entryOutput === undefined
              ? undefined
              : { entry, file: places.entryOutput },
          projectRoot: root,
        },
        this.fs,
      );
      this.others.set(entry, other);
    }
    return other;
  }

  /**
   * #2151: the one answer to who places `cnxPath`: another project's
   * resolver (`other`), or this run, for its own file and for a file in no
   * project. `path` is what the file is placed by: the run's own file as the
   * run names it, any other file where it really is. That is outside every
   * input directory, so the run's rule for its own files places a file in no
   * project too, beside its source or by its name in the header directory.
   */
  private placerOf(cnxPath: string): {
    other: PathResolver | null;
    path: string;
  } {
    if (this.owns(cnxPath)) return { other: null, path: cnxPath };
    const home = this.home(cnxPath);
    return { other: this.other(home), path: home };
  }

  /** A file generated beside its cnx source */
  private static beside(cnxPath: string, ext: string): string {
    return join(
      dirname(cnxPath),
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
   *
   * #2151: another project's header is named from that project's header
   * root, which is the directory a build puts on the search path for it.
   */
  getHeaderIncludePath(cnxPath: string, ext: THeaderExtension): string | null {
    const place = this.placerOf(cnxPath);
    if (place.other !== null) {
      return place.other.getHeaderIncludePath(place.path, ext);
    }
    const header = this.headerPathFor(cnxPath, ext);
    if (!PathWithin.tail(this.headerRoot(), header)) return null;
    // POSIX separators: this becomes the text inside `#include <...>`, which
    // is not a filesystem path in the generated C.
    return IncludePath.relative(this.headerRoot(), header);
  }

  /**
   * #2151: where another project's run writes the header of `cnxPath`, or
   * null for a file this run places. A run that writes nothing, the editor's,
   * has no place of its own to spell a quoted include from. It still has this
   * one: the header is where that project's run puts it.
   */
  otherProjectHeaderPathFor(
    cnxPath: string,
    ext: THeaderExtension,
  ): string | null {
    const place = this.placerOf(cnxPath);
    if (place.other === null) return null;
    return place.other.headerPathFor(place.path, ext);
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
    // #2151: another project's header goes where that project's run puts it.
    // This run's header directory does not move it.
    const place = this.placerOf(cnxPath);
    if (place.other !== null) {
      return place.other.headerPathFor(place.path, ext);
    }
    // A file in no project is placed from where it really is
    const path = place.path;
    const headerDir = this.headerRoot();

    const relativePath = this.getRelativePathFromInputs(path);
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
    // With no project root the shell's directory is the base (`base`).
    if (this.config.headerOutDir !== undefined) {
      const relativeFromBase = PathWithin.tail(this.base(), path);

      // Only keep the structure when the file really is under the base.
      if (relativeFromBase) {
        return join(
          this.config.headerOutDir,
          CnxSourcePath.withExtension(relativeFromBase, ext),
        );
      }

      // File outside the base, which is a file in no project (#2151): by
      // basename, so this run's header directory holds it
      return join(
        this.config.headerOutDir,
        CnxSourcePath.withExtension(basename(path), ext),
      );
    }

    // With no header directory named: beside its source
    return PathResolver.beside(path, ext);
  }

  /**
   * #2861: the tree the `.c`/`.cpp` at `output`, placed here for the source at
   * `cnxPath`, belongs to. 3.1 follows no symbolic link out of it.
   */
  sourceTree(cnxPath: string, output: string): string {
    const place = this.placerOf(cnxPath);
    if (place.other !== null) {
      return place.other.sourceTree(place.path, output);
    }
    return this.treeOf(place.path, output, {
      directory: this.config.outDir,
      namedByUser: this.config.outDirNamedByUser === true,
    });
  }

  /** #2861: as `sourceTree`, for the `.h`/`.hpp` at `output` */
  headerTree(cnxPath: string, output: string): string {
    const place = this.placerOf(cnxPath);
    if (place.other !== null) {
      return place.other.headerTree(place.path, output);
    }
    return this.treeOf(
      place.path,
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
    const project = resolve(this.project());
    return PathWithin.tail(project, named) === null ? named : project;
  }

  /**
   * #2151: whether `output`, generated from `cnxPath`, is written outside the
   * run's own places: its project, the entry's directory, and an output
   * directory typed on the command line. Outside them are another project, a
   * directory beside a source that is outside the project, and a directory
   * outside the project that a config names. There the run replaces, and a
   * clean removes, only what cnx generated.
   */
  writesElsewhere(cnxPath: string, output: string): boolean {
    if (this.placerOf(cnxPath).other !== null) return true;
    const directory = dirname(resolve(output));
    return !this.within(directory) && !this.typed(directory);
  }

  /** Whether `directory` is an output directory the person running cnx typed, or is under one */
  private typed(directory: string): boolean {
    return [
      { named: this.config.outDir, byUser: this.config.outDirNamedByUser },
      {
        named: this.config.headerOutDir,
        byUser: this.config.headerOutDirNamedByUser,
      },
    ].some(
      (root) =>
        root.byUser === true &&
        root.named !== undefined &&
        PathWithin.tail(root.named, directory) !== null,
    );
  }

  /**
   * #2151: whether `output`, placed for another project's `cnxPath`, is
   * inside that project, by where it really is. A config read from another
   * project names no place outside it for this run. Only such a config
   * places a file by what it names, so any other file's answer is yes.
   */
  placedInOwnProject(cnxPath: string, output: string): boolean {
    const place = this.placerOf(cnxPath);
    const root = place.other === null ? null : this.rootOf(place.path);
    if (root === null) return true;
    return (
      PathWithin.tail(this.real(root), this.real(dirname(resolve(output)))) !==
      null
    );
  }

  /**
   * #2151: the path `cnxPath` has within the other project that holds it,
   * which its include guard is made from: the guard that project's own run
   * gives the file. Null for the run's own file and for a file in no project,
   * whose guards the run's own base decides.
   */
  pathInOwnProject(cnxPath: string): string | null {
    if (this.owns(cnxPath)) return null;
    const home = this.home(cnxPath);
    const root = this.rootOf(home);
    return root === null ? null : PathWithin.tail(root, home);
  }
}

export default PathResolver;
