/**
 * What a walk remembers of one folder (#2938), so a later walk reads it again
 * only when it changed: its times as read, when that was, and what it held.
 */
interface IRememberedFolder {
  /** The folder's times when it was listed */
  readonly mtimeMs: number;
  readonly ctimeMs: number;
  /** When it was listed, in milliseconds */
  readonly readAtMs: number;
  /** The folder's real path, which a walk visits once */
  readonly realPath: string;
  /** The entries that are not folders, as paths */
  readonly files: readonly string[];
  /** The entries that are folders, as paths */
  readonly folders: readonly string[];
}

export default IRememberedFolder;
