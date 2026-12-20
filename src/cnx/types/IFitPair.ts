import type IFitFacts from "./IFitFacts";

/** What 2.1 knows of a value and of its place besides their types (#1498) */
interface IFitPair {
  readonly value: IFitFacts;
  readonly place: IFitFacts;
}

export default IFitPair;
