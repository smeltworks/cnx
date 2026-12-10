/**
 * #2623, #2583 round 4: the type a value flows into, read from wherever the
 * value lands. A declaration names its type and an assignment its target, as
 * the typer types them; a return names its function's return type; a call
 * argument and a struct literal's field name the type `ValuePositions` gives
 * them, a parameter's or a field's C name (#1618).
 */
import TypeText from "../../../utils/TypeText";
import type IOperandType from "../../../types/IOperandType";
import type IValuePosition from "../../../types/IValuePosition";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IFlowTarget from "../types/IFlowTarget";

class FlowTarget {
  /** A typed place: a declaration's type, an assignment's target, a return type */
  static ofType(type: IOperandType | null): IFlowTarget | null {
    if (type === null) return null;
    const enumType = type.category === "enum" ? type.enumTypeName : null;
    const bitmapType = type.bitmapTypeName ?? null;
    if (enumType === null && bitmapType === null) return null;
    return {
      enumType,
      bitmapType,
      dimensions: type.dimensions.length,
    };
  }

  /** A place named by its position: a parameter, or a struct literal's field */
  static ofPosition(
    position: IValuePosition,
    context: IAnalysisContext,
  ): IFlowTarget | null {
    if (position.typeText === null) return null;
    const name = TypeText.withoutDimensions(position.typeText);
    const symbols = context.symbols;
    const enumType = symbols.enumMembers.has(name) ? name : null;
    const bitmapType = symbols.bitmapFields.has(name) ? name : null;
    if (enumType === null && bitmapType === null) return null;
    return {
      enumType,
      bitmapType,
      dimensions: position.isArray ? position.dimensions.length : 0,
    };
  }
}

export default FlowTarget;
