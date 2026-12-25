/** What a compiler answered, and the files it was when it did */
interface IProbeAnswer {
  /** Each file it may have run, links followed, with its modification time */
  readonly files: string;
  /** The lines it answered with, never none */
  readonly lines: readonly string[];
}

export default IProbeAnswer;
