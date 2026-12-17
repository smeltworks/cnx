/**
 * ADR-015: a part that is one bit of an integer or a bitmap's field, or one
 * character of a string, with the place that holds it
 */
interface IUnitPart {
  /** The path of the place that holds it */
  readonly holder: string;
  readonly index: number;
  readonly noun: "bit" | "character";
}

export default IUnitPart;
