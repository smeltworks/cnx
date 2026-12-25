import IToolFailure from "./IToolFailure";

/** What one cppcheck run with the MISRA addon left to judge. */
interface IAddonReading {
  /** That cppcheck itself failed, or null when it ran. */
  readonly failure: IToolFailure | null;
  /** What it printed, findings included. */
  readonly output: string;
  /** The dump the addon read, or empty when cppcheck wrote none. */
  readonly dump: string;
}

export default IAddonReading;
