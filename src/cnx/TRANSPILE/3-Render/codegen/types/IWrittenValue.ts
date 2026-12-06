import type TPlannedBitValue from "../../../../types/TPlannedBitValue";

/**
 * The value a register's direct store writes (ADR-072 Part 2): one shape for
 * the handler that reads it off the assignment and the store that writes it
 * (third review of #2604)
 */
interface IWrittenValue {
  /** The value's C */
  readonly text: string;
  /** Its compile-time value, when it has one */
  readonly folded: number | undefined;
  /** What 2.2 planned of its bits (#2483) */
  readonly planned: TPlannedBitValue | null;
}

export default IWrittenValue;
