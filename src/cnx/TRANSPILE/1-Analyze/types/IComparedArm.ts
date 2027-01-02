import type IFunctionTypeFacts from "../../../types/IFunctionTypeFacts";
import type IOperandType from "../../../types/IOperandType";
import type TExpression from "../../../types/syntax/TExpression";

/**
 * ADR-029: one arm of a compared operand (`=`, `!=`) as the comparison judges
 * it: the operand itself, the value it parenthesizes, or an arm of a ternary,
 * which is compared where the ternary is (`FunctionComparison`)
 */
interface IComparedArm {
  readonly leaf: TExpression;
  /** Its type; null where 2.1 types none, as for `C_NULL` */
  readonly type: IOperandType | null;
  /**
   * The function types it can be (`FunctionTypeFacts.typesOf`): one for a
   * function or a value of a function type, one per overload for a name a
   * C++ run's overloads share, none for a value that is no function
   */
  readonly types: ReadonlyArray<IFunctionTypeFacts>;
  /** Whether it names a function, rather than being a value of a function type */
  readonly isName: boolean;
}

export default IComparedArm;
