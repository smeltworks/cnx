/** ADR-015: one file the build compiles, as its own command preprocesses it */
interface IUnitRun {
  /** The command's arguments, its compiler's aside */
  readonly args: readonly string[];
  /** Where the command runs */
  readonly directory: string;
  /** The file it compiles, resolved */
  readonly file: string;
  /** What else what is read of it depends on, as JSON: it keys the cache */
  readonly key: readonly unknown[];
  /** Stops its compiler, when nothing asks what is read of it any more */
  readonly stop: AbortSignal;
}

export default IUnitRun;
