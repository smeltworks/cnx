import BitFieldRange from "./BitFieldRange";
import type IHeaderFieldReading from "../types/IHeaderFieldReading";

/**
 * ADR-015: whether a value of a header struct has to give a field, so a
 * struct initializer that leaves it out is E0965 and a read before it is
 * written is E0381. Not a bit-field cnx cannot write (BitFieldRange), and not
 * a C++ field its default member initializer gives a value: the class's
 * construction defines it.
 */
class HeaderFieldDefinition {
  static mustDefine(field: IHeaderFieldReading): boolean {
    return (
      BitFieldRange.isWritable(field) && field.info.hasDefaultValue !== true
    );
  }
}

export default HeaderFieldDefinition;
