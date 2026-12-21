import BitFieldIntegerType from "./BitFieldIntegerType";
import type IOperandType from "../types/IOperandType";

/**
 * The one answer to "does this place hold one number" (#1498), by the
 * essential category 2.1 settled, which a C typedef takes from the type it
 * names
 */
class NumberPlace {
  /**
   * A place for one number: an integer, a float, a bool or a whole bitmap.
   * An array holds its elements, each judged where it lands (#1618); an
   * enum's, a character's, a struct's, a string's and a handle's are their
   * own rules'.
   */
  static holdsOne(place: IOperandType): boolean {
    if (place.dimensions.length > 0) return false;
    if (place.bitmapTypeName !== null) return true;
    return (
      place.category === "signed" ||
      place.category === "unsigned" ||
      place.category === "floating" ||
      place.category === "boolean"
    );
  }

  /**
   * The number type a message names a place by, where a string, a C pointer
   * or a struct lands as one number (E0914, E0969, E0971): a place for one
   * number, or an enum's, whose members C holds as numbers. A C bit-field's
   * is the integer it is judged as. Null for any other place
   */
  /**
   * A place for one integer: a signed or an unsigned one, a C bit-field
   * included, and no whole bitmap, which takes an integer apart (ADR-034)
   */
  static holdsInteger(place: IOperandType): boolean {
    return (
      place.dimensions.length === 0 &&
      place.bitmapTypeName === null &&
      (place.category === "signed" || place.category === "unsigned")
    );
  }

  static typeNameOf(place: IOperandType): string | null {
    const enumPlace =
      place.enumTypeName !== null && place.dimensions.length === 0;
    return NumberPlace.holdsOne(place) || enumPlace
      ? BitFieldIntegerType.of(place)
      : null;
  }
}

export default NumberPlace;
