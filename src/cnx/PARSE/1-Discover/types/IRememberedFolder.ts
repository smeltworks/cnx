import type IReadTimes from "./IReadTimes";

/**
 * What a walk remembers of one folder (#2938), so a later walk reads it again
 * only when it changed: its times as read, when that was, and what it held.
 */
interface IRememberedFolder extends IReadTimes {
  /** The folder's real path, which a walk visits once */
  readonly realPath: string;
  /** The entries that are not folders and that the walk wants, as paths */
  readonly files: readonly string[];
  /** The entries that are folders, as paths */
  readonly folders: readonly string[];
}

export default IRememberedFolder;
