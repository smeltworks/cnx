import type ITypeAssignmentPair from "../../../types/ITypeAssignmentPair";
import type TExpression from "../../../types/syntax/TExpression";
import type TTypeAssignmentVerb from "./TTypeAssignmentVerb";

/** One value landing in one place, as a type-assignment error words it (#1498) */
interface ITypeAssignmentReport {
  readonly leaf: TExpression;
  /** The value as its author wrote it: a compound's as the compound */
  readonly written: string;
  readonly facts: ITypeAssignmentPair;
  /** The place's type as its position or its cast writes it */
  readonly placeText: string;
  readonly verb: TTypeAssignmentVerb;
}

export default ITypeAssignmentReport;
