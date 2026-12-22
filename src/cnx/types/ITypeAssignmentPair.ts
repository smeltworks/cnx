import type IPlaceFacts from "./IPlaceFacts";
import type IValueFacts from "./IValueFacts";
import type TTypeMatch from "../utils/types/TTypeMatch";

/** What 2.1 knows of a value and of its place besides their types (#1498) */
interface ITypeAssignmentPair {
  readonly value: IValueFacts;
  readonly place: IPlaceFacts;
  /**
   * ADR-029: whether a function's type is the function type its place takes,
   * E0879's question; "unknown" where a side's type is not read, and null
   * where the value or the place is no function
   */
  readonly signature: TTypeMatch | null;
}

export default ITypeAssignmentPair;
