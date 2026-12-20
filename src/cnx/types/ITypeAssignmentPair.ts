import type ITypeAssignmentFacts from "./ITypeAssignmentFacts";

/** What 2.1 knows of a value and of its place besides their types (#1498) */
interface ITypeAssignmentPair {
  readonly value: ITypeAssignmentFacts;
  readonly place: ITypeAssignmentFacts;
}

export default ITypeAssignmentPair;
