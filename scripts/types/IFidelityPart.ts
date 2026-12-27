import type IFidelityProblem from "./IFidelityProblem";

/** One kind of text the formatter check tried, and what it found in them. */
interface IFidelityPart {
  /** What a message calls the texts, in the plural. */
  readonly name: string;
  readonly tried: number;
  readonly problems: readonly IFidelityProblem[];
}

export default IFidelityPart;
