import type IFileStats from "../../types/IFileStats";
import type IReadTimes from "./types/IReadTimes";

/**
 * Whether what was read of a folder or a file is still what is there
 * (#2938): the one rule for a folder's listing and a file's text, so a
 * server reads again only what changed.
 */
class ReadTimes {
  /**
   * The coarsest step a filesystem records its times in: FAT's two seconds.
   * What was read sooner than this after it last changed can change again
   * and show the same times, so it is not trusted.
   */
  static readonly TIMESTAMP_STEP_MS = 2000;

  /**
   * Whether `known` still holds, with the times the folder or file has now.
   * Writing to it changes its times: the written time, and the changed time
   * that no program can set back.
   */
  static hold<T extends IReadTimes>(
    known: T | undefined,
    times: IFileStats,
  ): known is T {
    return (
      known?.mtimeMs === times.mtimeMs &&
      known.ctimeMs === times.ctimeMs &&
      known.readAtMs - known.mtimeMs >= ReadTimes.TIMESTAMP_STEP_MS
    );
  }
}

export default ReadTimes;
