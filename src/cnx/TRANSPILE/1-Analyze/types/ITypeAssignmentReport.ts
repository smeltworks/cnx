import type ITypeAssignmentPair from "../../../types/ITypeAssignmentPair";
import type IOperandType from "../../../types/IOperandType";
import type TTypeAssignmentValue from "../../../types/TTypeAssignmentValue";
import type TExpression from "../../../types/syntax/TExpression";
import type TTypeAssignmentVerb from "./TTypeAssignmentVerb";

/** One value landing in one place, as a type-assignment error words it (#1498) */
interface ITypeAssignmentReport {
  readonly leaf: TExpression;
  /** The value as the check judged it */
  readonly value: TTypeAssignmentValue;
  /** The place's type; null for a C pointer parameter, which has none */
  readonly place: IOperandType | null;
  /** The value as its author wrote it: a compound's as the compound */
  readonly written: string;
  /** E0866: the sizes the check compared the value at, where not its own */
  readonly comparedShape?: ReadonlyArray<number | string>;
  readonly facts: ITypeAssignmentPair;
  /** The place's type as its position or its cast writes it */
  readonly placeText: string;
  readonly verb: TTypeAssignmentVerb;
}

export default ITypeAssignmentReport;
