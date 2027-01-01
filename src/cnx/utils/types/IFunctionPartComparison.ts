import type IFunctionTypePart from "./IFunctionTypePart";
import type TTypeMatch from "./TTypeMatch";

/**
 * One part of two function types, their results or the parameter each has
 * at one position, with C type identity's answer for the pair
 */
interface IFunctionPartComparison {
  readonly one: IFunctionTypePart;
  readonly other: IFunctionTypePart;
  readonly match: TTypeMatch;
}

export default IFunctionPartComparison;
