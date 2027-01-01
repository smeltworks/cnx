import { join } from "node:path";
import type IFileSystem from "../../types/IFileSystem";
import type IFileStats from "../../types/IFileStats";
import CaughtError from "../../utils/CaughtError";
import ReadTimes from "./ReadTimes";
import UnreadablePath from "./UnreadablePath";
import type IFolderWalk from "./types/IFolderWalk";
import type IRememberedFolder from "./types/IRememberedFolder";
import type IWalkedFolder from "./types/IWalkedFolder";

/** One walk: what it was given, and what it has found so far */
interface IWalk {
  readonly fs: IFileSystem;
  readonly wants: (path: string) => boolean;
  readonly remembered: Map<string, IRememberedFolder> | undefined;
  readonly nowMs: number;
  /** The real path of each folder listed, which is listed once */
  readonly visited: Set<string>;
  /** Every folder the walk came to, a second way into one already walked too */
  readonly reached: Set<string>;
  readonly folders: IWalkedFolder[];
  readonly passedOver: { folder: string; reason: string }[];
}

/**
 * The folders below a folder: the one walk for an include entry that ends in
 * `/**` and for the files of an editor's workspace (#2938).
 *
 * A folder is walked once, by its real path, so a link that points back at a
 * folder already walked ends there. A folder the run may not read, and one
 * that went after it was listed, is passed over and reported as such: it
 * holds nothing the run can read.
 */
class FolderTree {
  /**
   * `directory` and every folder below it.
   *
   * @param wants - Whether the walk's caller wants an entry that is not a
   *   folder. A folder's listing keeps those alone, so a walk over what is
   *   remembered passes over no entry a second time. One memory therefore
   *   serves one answer to this.
   * @param remembered - What an earlier walk read, by folder. A folder whose
   *   times are as they were is not listed again (`ReadTimes`); adding,
   *   removing or renaming an entry changes its folder's times. The walk
   *   writes what it read, and forgets each folder it did not reach.
   * @param nowMs - The time of this walk
   */
  static below(
    directory: string,
    fs: IFileSystem,
    wants: (path: string) => boolean,
    remembered?: Map<string, IRememberedFolder>,
    nowMs: number = Date.now(),
  ): IFolderWalk {
    const walk: IWalk = {
      fs,
      wants,
      remembered,
      nowMs,
      visited: new Set(),
      reached: new Set(),
      folders: [],
      passedOver: [],
    };
    FolderTree._walk(directory, walk);
    if (remembered !== undefined) {
      for (const folder of [...remembered.keys()]) {
        if (!walk.reached.has(folder)) remembered.delete(folder);
      }
    }
    return { folders: walk.folders, passedOver: walk.passedOver };
  }

  private static _walk(folder: string, walk: IWalk): void {
    let listing: IRememberedFolder;
    try {
      listing = FolderTree._listingOf(folder, walk);
    } catch (error) {
      if (!UnreadablePath.says(error)) throw error;
      walk.passedOver.push({ folder, reason: CaughtError.messageOf(error) });
      return;
    }
    walk.reached.add(folder);
    if (walk.visited.has(listing.realPath)) {
      return;
    }
    walk.visited.add(listing.realPath);
    walk.folders.push({ folder, files: listing.files });
    for (const below of listing.folders) {
      FolderTree._walk(below, walk);
    }
  }

  /** The folder's listing: the one remembered, when its times still hold */
  private static _listingOf(folder: string, walk: IWalk): IRememberedFolder {
    if (walk.remembered === undefined) {
      return FolderTree._list(folder, walk, { mtimeMs: 0, ctimeMs: 0 });
    }
    const times = walk.fs.stat(folder);
    const known = walk.remembered.get(folder);
    if (ReadTimes.hold(known, times)) {
      return known;
    }
    const listing = FolderTree._list(folder, walk, times);
    walk.remembered.set(folder, listing);
    return listing;
  }

  /** The folder as it is now */
  private static _list(
    folder: string,
    walk: IWalk,
    times: IFileStats,
  ): IRememberedFolder {
    const realPath = walk.fs.realpath ? walk.fs.realpath(folder) : folder;
    const files: string[] = [];
    const folders: string[] = [];
    for (const name of walk.fs.readdir(folder)) {
      const path = join(folder, name);
      if (walk.fs.isDirectory(path)) {
        folders.push(path);
      } else if (walk.wants(path)) {
        files.push(path);
      }
    }
    return {
      mtimeMs: times.mtimeMs,
      ctimeMs: times.ctimeMs,
      readAtMs: walk.nowMs,
      realPath,
      files,
      folders,
    };
  }
}

export default FolderTree;
