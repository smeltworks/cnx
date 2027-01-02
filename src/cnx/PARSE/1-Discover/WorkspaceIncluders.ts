import { basename } from "node:path";
import type IFileSystem from "../../types/IFileSystem";
import CnxSourcePath from "../../utils/CnxSourcePath";
import CodeUnitOrder from "../../utils/CodeUnitOrder";
import DependencyGraph from "./DependencyGraph";
import FolderTree from "./FolderTree";
import ReadTimes from "./ReadTimes";
import UnreadablePath from "./UnreadablePath";
import type IRememberedFile from "./types/IRememberedFile";
import type IWorkspaceMemory from "./types/IWorkspaceMemory";
import type IWorkspaceSource from "./types/IWorkspaceSource";

/**
 * #2938: the cnx files of an editor's workspace that reach a file through
 * `.cnx` includes. An editor transpiles the one file it has open, and these
 * are the rest of that file's program.
 *
 * An editor asks on every change, so a search does as little as the answer
 * allows. A folder is listed, and a file read, only when its times changed
 * since the last search (`ReadTimes`). A file's includes are resolved only
 * when its text holds the name of a file already found: an include names
 * the file it resolves to, so a text without the name cannot include it.
 */
class WorkspaceIncluders {
  /**
   * The files below `workspaceDir` that reach `rootPath`, in the order a run
   * lists its own files: each after the files it includes, so the last is an
   * entry.
   *
   * @param rootPath - The file, as an absolute path
   * @param workspaceDir - The folder the editor has open, as an absolute path
   * @param memory - What the last search read, which this one writes
   * @param cnxIncludesOf - The `.cnx` files a file includes, as absolute
   *   paths, resolved as a run resolves its own files' includes
   */
  static of(
    rootPath: string,
    workspaceDir: string,
    fs: IFileSystem,
    memory: IWorkspaceMemory,
    cnxIncludesOf: (file: IWorkspaceSource) => readonly string[],
  ): IWorkspaceSource[] {
    const nowMs = Date.now();
    const sources = WorkspaceIncluders._sources(
      workspaceDir,
      fs,
      memory,
      nowMs,
    );
    const reaching = WorkspaceIncluders._reaching(
      rootPath,
      sources,
      cnxIncludesOf,
    );
    return WorkspaceIncluders._ordered(reaching).flatMap((path) => {
      const source = sources.get(path);
      return source === undefined ? [] : [{ path, source }];
    });
  }

  /**
   * The text of every cnx file below the workspace, by path. Every folder is
   * searched: a library's cnx files are below `.pio/libdeps`, which a run's
   * own search path reaches.
   */
  private static _sources(
    workspaceDir: string,
    fs: IFileSystem,
    memory: IWorkspaceMemory,
    nowMs: number,
  ): Map<string, string> {
    const sources = new Map<string, string>();
    const walk = FolderTree.below(
      workspaceDir,
      fs,
      (path) => CnxSourcePath.isSource(path),
      memory.folders,
      nowMs,
    );
    for (const walked of walk.folders) {
      for (const path of walked.files) {
        const source = WorkspaceIncluders._textOf(
          path,
          fs,
          memory.files,
          nowMs,
        );
        if (source !== null) sources.set(path, source);
      }
    }
    for (const path of [...memory.files.keys()]) {
      if (!sources.has(path)) memory.files.delete(path);
    }
    return sources;
  }

  /**
   * A file's text: the one remembered, when its times still hold. Null for a
   * file that went or that the run may not read, which includes nothing.
   */
  private static _textOf(
    path: string,
    fs: IFileSystem,
    remembered: Map<string, IRememberedFile>,
    nowMs: number,
  ): string | null {
    try {
      const times = fs.stat(path);
      const known = remembered.get(path);
      if (ReadTimes.hold(known, times)) return known.source;
      const source = fs.readFile(path);
      remembered.set(path, {
        mtimeMs: times.mtimeMs,
        ctimeMs: times.ctimeMs,
        readAtMs: nowMs,
        source,
      });
      return source;
    } catch (error) {
      if (!UnreadablePath.says(error)) throw error;
      return null;
    }
  }

  /**
   * Each file that reaches `rootPath`, with the `.cnx` files it includes:
   * the files that include the root, then the files that include those, and
   * so on until a round finds none.
   */
  private static _reaching(
    rootPath: string,
    sources: ReadonlyMap<string, string>,
    cnxIncludesOf: (file: IWorkspaceSource) => readonly string[],
  ): Map<string, readonly string[]> {
    // Resolved once a search, for a file asked about in more than one round
    const resolved = new Map<string, readonly string[]>();
    const includesOf = (file: IWorkspaceSource): readonly string[] => {
      const known = resolved.get(file.path) ?? cnxIncludesOf(file);
      resolved.set(file.path, known);
      return known;
    };

    const reaching = new Map<string, readonly string[]>();
    let found = [rootPath];
    while (found.length > 0) {
      const below = new Set(found);
      const names = [...new Set(found.map((path) => basename(path)))];
      found = [];
      for (const [path, source] of sources) {
        if (reaching.has(path)) continue;
        // A text that names none of them includes none of them
        if (!names.some((name) => source.includes(name))) continue;
        const includes = includesOf({ path, source });
        if (includes.some((included) => below.has(included))) {
          reaching.set(path, includes);
          found.push(path);
        }
      }
    }
    return reaching;
  }

  /**
   * The reaching files, each after the ones it includes. Sorted first: a
   * folder lists its entries in an order that differs by machine, and the
   * order decides which of two entries is the last.
   */
  private static _ordered(
    reaching: ReadonlyMap<string, readonly string[]>,
  ): string[] {
    const order = new DependencyGraph();
    for (const path of [...reaching.keys()].sort(CodeUnitOrder.compare)) {
      order.addFile(path);
      for (const included of reaching.get(path) ?? []) {
        if (reaching.has(included)) order.addDependency(path, included);
      }
    }
    return order.getSortedFiles();
  }
}

export default WorkspaceIncluders;
