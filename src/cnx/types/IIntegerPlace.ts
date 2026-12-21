/** What an integer place holds: its bits, a field's own, and its sign */
interface IIntegerPlace {
  readonly width: number;
  readonly signed: boolean;
}

export default IIntegerPlace;
