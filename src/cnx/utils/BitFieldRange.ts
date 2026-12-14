import ForeignTypeFacts from "./ForeignTypeFacts";
import type IHeaderFieldReading from "../types/IHeaderFieldReading";
import type IOperandType from "../types/IOperandType";

/**
 * ADR-072 ruling 20 and #2494: a C header bit-field with no range cnx can
 * judge a value by -- one whose sign the compiler chooses, or one whose width
 * cnx cannot read -- which cnx neither reads nor writes (E0944, E0946).
 *
 * ADR-015: so it is no part of a value a program must write. A struct's
 * initializer gives every field but such a bit-field, and a struct written
 * field by field is defined once each of the others is.
 */
class BitFieldRange {
  /** Whether a value is a bit-field cnx has no range for */
  static isUnknown(operand: IOperandType | null | undefined): boolean {
    return (
      operand?.signChosenByCompiler === true || operand?.bitWidthUnread === true
    );
  }

  /** Whether cnx can give a header struct's field a value */
  static isWritable(field: IHeaderFieldReading): boolean {
    return !BitFieldRange.isUnknown(ForeignTypeFacts.readField(field));
  }
}

export default BitFieldRange;
