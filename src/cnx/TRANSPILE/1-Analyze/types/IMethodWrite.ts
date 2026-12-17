import type TExpression from "../../../types/syntax/TExpression";

/** A C++ method call that may write the object it is called on */
interface IMethodWrite {
  /** The object the method is called on, as written before the method */
  readonly receiver: TExpression;
  /** The method's name as the call spells it */
  readonly method: string;
  /** The index in the chain of the call that may write `receiver` */
  readonly callAt: number;
}

export default IMethodWrite;
