import type IHeaderFieldReading from "../types/IHeaderFieldReading";

/**
 * ADR-015: whether a value of a header struct has to give a field, so a
 * struct initializer that leaves it out is E0965 and a read before it is
 * written is E0381: each field but a C++ field its default member
 * initializer gives a value, which the class's construction defines. A
 * bit-field cnx cannot write (E0944, E0946) is one too, so no value of its
 * struct is fully defined until its header is fixed (`UndefinableStruct`).
 */
class HeaderFieldDefinition {
  static mustDefine(field: IHeaderFieldReading): boolean {
    return field.info.hasDefaultValue !== true;
  }
}

export default HeaderFieldDefinition;
