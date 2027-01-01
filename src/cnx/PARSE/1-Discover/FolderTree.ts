import { join } from "node:path";
import type IFileSystem from "../../types/IFileSystem";
import type IRememberedFolder from "./types/IRememberedFolder";

/** One folder of a walk, and the entries in it that are not folders */
interface IWalkedFolder {
  readonly folder: string;
  readonly files: readonly string[];
}

/**
 * The folders below a folder: the one walk for an include entry that ends in
 * `/**` and for the files of an editor's workspace (#2938).
 *
 * A folder is walked once, by its real path, so a link that points back at a
 * folder already walked ends there. A folder the run may not read, and one
 * that went after it was listed, is passed over: it holds nothing the run
 * can read.
 */
class FolderTree {
  /**
   * The coarsest step a filesystem records a folder's times in: FAT's two
   * seconds. A folder listed sooner than this after it last changed can
   * change again and show the same times, so its listing is not trusted.
   */
  static readonly TIMESTAMP_STEP_MS = 2000;

  /**
   * `directory` and every folder below it, a parent before its children.
   *
   * @param remembered - What an earlier walk read, by folder. A folder whose
   *   times are as they were is not listed again; adding, removing or
   *   renaming an entry changes its folder's times. The walk writes what it
   *   read, and forgets each folder it did not reach.
   * @param nowMs - The time of this walk
   */
  static below(
    directory: string,
    fs: IFileSystem,
    remembered?: Map<string, IRememberedFolder>,
    nowMs: number = Date.now(),
  ): IWalkedFolder[] {
    const walked: IWalkedFolder[] = [];
    // Every folder the walk came to, a second way into one already walked too
    const reached = new Set<string>();
    FolderTree._walk(
      directory,
      fs,
      new Set(),
      reached,
      walked,
      remembered,
      nowMs,
    );
    if (remembered !== undefined) {
      for (const folder of [...remembered.keys()]) {
        if (!reached.has(folder)) remembered.delete(folder);
      }
    }
    return walked;
  }

  private static _walk(
    folder: string,
    fs: IFileSystem,
    visited: Set<string>,
    reached: Set<string>,
    walked: IWalkedFolder[],
    remembered: Map<string, IRememberedFolder> | undefined,
    nowMs: number,
  ): void {
    reached.add(folder);
    let listing: IRememberedFolder;
    try {
      listing =
        remembered === undefined
          ? FolderTree._list(folder, fs, { mtimeMs: 0, ctimeMs: 0 }, nowMs)
          : FolderTree._recalled(folder, fs, remembered, nowMs);
    } catch {
      // It went since it was listed, or the run may not read it
      reached.delete(folder);
      return;
    }
    if (visited.has(listing.realPath)) {
      return;
    }
    visited.add(listing.realPath);
    walked.push({ folder, files: listing.files });
    for (const below of listing.folders) {
      FolderTree._walk(below, fs, visited, reached, walked, remembered, nowMs);
    }
  }

  /** The folder's listing: the one remembered, when its times still hold */
  private static _recalled(
    folder: string,
    fs: IFileSystem,
    remembered: Map<string, IRememberedFolder>,
    nowMs: number,
  ): IRememberedFolder {
    const times = fs.stat(folder);
    const known = remembered.get(folder);
    if (
      known?.mtimeMs === times.mtimeMs &&
      known.ctimeMs === times.ctimeMs &&
      known.readAtMs - known.mtimeMs >= FolderTree.TIMESTAMP_STEP_MS
    ) {
      return known;
    }
    const listing = FolderTree._list(folder, fs, times, nowMs);
    remembered.set(folder, listing);
    return listing;
  }

  /** The folder as it is now */
  private static _list(
    folder: string,
    fs: IFileSystem,
    times: { readonly mtimeMs: number; readonly ctimeMs: number },
    nowMs: number,
  ): IRememberedFolder {
    const realPath = fs.realpath ? fs.realpath(folder) : folder;
    const files: string[] = [];
    const folders: string[] = [];
    for (const name of fs.readdir(folder)) {
      const path = join(folder, name);
      if (fs.isDirectory(path)) {
        folders.push(path);
      } else {
        files.push(path);
      }
    }
    return {
      mtimeMs: times.mtimeMs,
      ctimeMs: times.ctimeMs,
      readAtMs: nowMs,
      realPath,
      files,
      folders,
    };
  }
}

export default FolderTree;
