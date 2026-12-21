/** What an integer converts as: its bits, its sign, and what it is called */
interface IIntegerSource {
  readonly width: number;
  /** Null for a bit extraction, which says which bits it takes and no sign */
  readonly signed: boolean | null;
  readonly name: string;
}

export default IIntegerSource;
