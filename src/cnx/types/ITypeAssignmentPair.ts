import type IPlaceFacts from "./IPlaceFacts";
import type IValueFacts from "./IValueFacts";

/** What 2.1 knows of a value and of its place besides their types (#1498) */
interface ITypeAssignmentPair {
  readonly value: IValueFacts;
  readonly place: IPlaceFacts;
}

export default ITypeAssignmentPair;
