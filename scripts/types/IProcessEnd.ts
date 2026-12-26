/** How a program ended. Of the facts that are there, the first one decides. */
interface IProcessEnd {
  /** Why it did not start, or why Node stopped reading it */
  error?: Error;
  /** The time limit that stopped it, in milliseconds */
  timeLimit?: number;
  /** The limit on what it may print that stopped it, in bytes */
  outputLimit?: number;
  /** The signal that ended it */
  signal?: string | null;
  /** The exit status, when it ended by itself */
  status?: number | null;
}

export default IProcessEnd;
