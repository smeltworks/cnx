import BitFieldIntegerType from "./BitFieldIntegerType";
import BitFieldText from "./BitFieldText";
import NumberPlace from "./NumberPlace";
import TypeCheckUtils from "./TypeCheckUtils";
import TypeAssignmentVerdicts from "./TypeAssignmentVerdicts";
import TYPE_WIDTH from "../types/TYPE_WIDTH";
import type IOperandType from "../types/IOperandType";
import type TTypeAssignmentVerdict from "../types/TTypeAssignmentVerdict";
import type IIntegerSource from "../types/IIntegerSource";
import type IIntegerPlace from "../types/IIntegerPlace";

/**
 * ADR-024 (MISRA C:2012 Rule 10.3): an integer converts to an integer no
 * narrower and of its sign. Anything else is a cast's or a bit extraction's
 * to say. The one reading of which integer a value and a place are, for the
 * check that judges the pair and for the message that names it.
 */
class IntegerConversion {
  /**
   * Whether `valueType` converts to the integer `place` holds: narrowing
   * when it has more bits, a sign change when its sign differs, and
   * decided elsewhere when either is no integer this rule reads.
   * `operations` is false for a cast, which evaluates its operation at the
   * type it casts to (ADR-024), so only an operand's own type is judged.
   */
  static judge(
    valueType: IOperandType,
    place: IOperandType,
    operations: boolean,
  ): TTypeAssignmentVerdict {
    const into = IntegerConversion.placeOf(place);
    const from = IntegerConversion.sourceOf(valueType, operations);
    if (into === null || from === null) {
      return TypeAssignmentVerdicts.DECIDED_ELSEWHERE;
    }
    if (from.width > into.width) {
      return TypeAssignmentVerdicts.needsCast("narrowing");
    }
    return from.signed !== null && from.signed !== into.signed
      ? TypeAssignmentVerdicts.needsCast("signChange")
      : TypeAssignmentVerdicts.CONVERTS;
  }

  /**
   * The integer a place holds, or null for no integer's: a C typedef's is
   * the integer it names (#2721), and a field holds its own width, which
   * the integer holding it is wider than (ADR-034, ADR-072). A window of
   * bits is ADR-007's to judge, and a whole bitmap takes each field's bits
   * from an integer (ADR-034)
   */
  static placeOf(place: IOperandType): IIntegerPlace | null {
    if (!NumberPlace.holdsInteger(place) || place.form.kind === "bitRange") {
      return null;
    }
    const type = BitFieldIntegerType.of(place);
    if (!TypeCheckUtils.isInteger(type)) return null;
    return {
      width: place.bitWidth ?? TYPE_WIDTH[type],
      signed: TypeCheckUtils.isSigned(type),
    };
  }

  /**
   * The integer a value converts as, or null for one this rule does not
   * judge: a bit extraction by the bits it takes (ADR-072); an operation at
   * the integer type it is evaluated at, unless `operations` is false; any
   * other integer at its width on this target, a field's own. An integer
   * whose width cnx does not read -- a header's -- is C's
   */
  static sourceOf(
    valueType: IOperandType,
    operations: boolean,
  ): IIntegerSource | null {
    const form = valueType.form;
    if (form.kind === "bitRange") {
      return form.width === null
        ? null
        : {
            width: form.width,
            signed: null,
            name: BitFieldText.named(form.width, "extraction"),
          };
    }
    if (form.kind === "composite") {
      return operations && valueType.bitWidth !== null
        ? IntegerConversion.named(valueType.typeName)
        : null;
    }
    if (valueType.dimensions.length > 0 || valueType.bitWidth === null) {
      return null;
    }
    if (valueType.category !== "signed" && valueType.category !== "unsigned") {
      return null;
    }
    const signed = valueType.category === "signed";
    const name = `${signed ? "i" : "u"}${valueType.bitWidth}`;
    return {
      width: valueType.bitWidth,
      signed,
      name: TypeCheckUtils.isInteger(name)
        ? name
        : BitFieldText.named(valueType.bitWidth),
    };
  }

  /** A cnx integer type by its name, as an operation is evaluated at one */
  private static named(typeName: string | null): IIntegerSource | null {
    if (typeName === null || !TypeCheckUtils.isInteger(typeName)) return null;
    return {
      width: TYPE_WIDTH[typeName],
      signed: TypeCheckUtils.isSigned(typeName),
      name: typeName,
    };
  }
}

export default IntegerConversion;
