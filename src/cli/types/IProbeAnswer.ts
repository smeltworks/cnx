/** What a compiler answered, and the files it was when it did */
interface IProbeAnswer {
  /** Each file run for it, links followed, with its modification time */
  readonly files: string;
  /** The lines it answered with; none is an answer too */
  readonly lines: readonly string[];
}

export default IProbeAnswer;
