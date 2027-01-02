/**
 * When a folder or a file was read, and its times then (#2938): what
 * `ReadTimes.hold` compares with its times now.
 */
interface IReadTimes {
  /** Its times when it was read */
  readonly mtimeMs: number;
  readonly ctimeMs: number;
  /** When it was read, in milliseconds */
  readonly readAtMs: number;
}

export default IReadTimes;
