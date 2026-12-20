import type IOperandType from "../types/IOperandType";

/**
 * Whether an operand is a function: a cnx one, typed by its own callback
 * type (ADR-029), a variable or field of one, or a header's function or
 * pointer to a function, an ISR among them (ADR-040). One answer for the
 * type-assignment check (#1498) and for what a subscript may do to the operand.
 */
class FunctionOperand {
  /** A function, or an array of them */
  static isFunctionTyped(t: IOperandType): boolean {
    return t.callbackTypeName !== null || t.functionPointer === true;
  }

  /** One function as a value; an array of them is an array */
  static isFunction(t: IOperandType): boolean {
    return FunctionOperand.isFunctionTyped(t) && t.dimensions.length === 0;
  }
}

export default FunctionOperand;
