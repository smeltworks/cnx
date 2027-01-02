import type IReadTimes from "./IReadTimes";

/**
 * What a search of an editor's workspace remembers of one cnx file (#2938),
 * so a later search reads it again only when it changed: its times as read,
 * when that was, and its text.
 */
interface IRememberedFile extends IReadTimes {
  readonly source: string;
}

export default IRememberedFile;
