/** When a file last became what it is now */
interface IFileStats {
  /** When its content was last written, in milliseconds. Whoever writes it can set this back. */
  readonly mtimeMs: number;
  /**
   * When anything about it last changed, in milliseconds. The system sets this
   * and no program can, so a file that replaces another as old has its own.
   */
  readonly ctimeMs: number;
}

export default IFileStats;
