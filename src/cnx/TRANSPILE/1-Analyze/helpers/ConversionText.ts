/**
 * The words of ADR-024's conversion diagnostics, held once for every rule
 * that reports one (#1498): E0945, a value of another essential type
 * category; E0891, a floating value converted to an integer; E0869, an
 * integer narrowed or its sign changed; E0959, an `f64` converted to `f32`.
 * Each rule decides which pair it reports; how the pair is worded is here,
 * so one code reads the same whichever rule found it.
 */

import type TEssentialCategory from "../../../types/TEssentialCategory";

/** How each essential category is named in E0945's message */
const CATEGORY_NAME: Readonly<Record<TEssentialCategory, string>> = {
  signed: "a signed integer",
  unsigned: "an unsigned integer",
  floating: "a floating",
  boolean: "a bool",
  enum: "an enum",
  character: "a character",
  none: "an untyped",
};

/** E0945's help for each category a number's place does not take */
const INTO_NUMBER: Partial<
  Record<TEssentialCategory, (asNumber: string) => string>
> = {
  boolean: () =>
    "A bool is not a number (ADR-024); write the number it stands for: (value = true) ? 1 : 0",
  character: (asNumber) =>
    `Cast the character to say it is a number: ${asNumber} (ADR-024)`,
  enum: (asNumber) =>
    `Cast the enum value to say it is a number: ${asNumber} (ADR-024)`,
};

class ConversionText {
  /**
   * E0945's help for a value of `category` where an integer goes, written as
   * the cast `asNumber`; undefined for a category an integer takes
   */
  static intoIntegerHelp(
    category: TEssentialCategory,
    asNumber: string,
  ): string | undefined {
    return INTO_NUMBER[category]?.(asNumber);
  }

  /**
   * E0945's help for any pair: from a bitmap, which no bool or float takes;
   * into a bitmap, which takes an integer cast, but from a bool, which
   * names its number; and into a number, as `intoIntegerHelp` says, or by
   * a cast for an integer into a float
   */
  static categoryHelp(
    category: TEssentialCategory,
    fromBitmap: boolean,
    intoBitmap: boolean,
    asNumber: string,
  ): string {
    if (fromBitmap) {
      return "A bitmap converts only as the unsigned integer that holds it (ADR-034); say what makes it true, or read its integer: value != 0";
    }
    // A bool casts to no integer, so its help is the same into a bitmap
    if (intoBitmap && category !== "boolean") {
      return "A bitmap takes only an integer, which supplies each field's bits (ADR-034): cast the value to an unsigned integer first";
    }
    return (
      ConversionText.intoIntegerHelp(category, asNumber) ??
      `Write the conversion as a cast: ${asNumber} (ADR-024)`
    );
  }

  /** E0945's name for a category, or for a bitmap, which ADR-034 names */
  static categoryName(category: TEssentialCategory, bitmap = false): string {
    return bitmap ? "a bitmap" : CATEGORY_NAME[category];
  }

  /** E0945: MISRA C:2012 Rule 10.3, a value of another category */
  static category(what: string, target: string, written: string): string {
    return `Cannot assign ${what} value to ${target} (MISRA C:2012 Rule 10.3): '${written}'`;
  }

  /** E0891: a floating value where an integer goes */
  static floatToInteger(floating: string, target: string): string {
    return `Implicit conversion from floating ${floating} to integer ${target}`;
  }

  /** E0891's help: the cast, which saturates (ADR-024) */
  static floatToIntegerHelp(castType: string): string {
    return `Write the conversion as a cast, which saturates: (${castType})value (ADR-024)`;
  }

  /** E0869: a value wider than its target */
  static narrowing(verb: string, source: string, into: string): string {
    return `Cannot ${verb} ${source} to ${into} (narrowing)`;
  }

  /** E0869: a value whose sign the target's does not match */
  static signChange(verb: string, source: string, into: string): string {
    return `Cannot ${verb} ${source} to ${into} (sign change)`;
  }

  /** E0959: an `f64` value where an `f32` goes, which rounds it */
  static floatNarrowing(written: string): string {
    return `Cannot assign an f64 value to f32 (MISRA C:2012 Rule 10.3): '${written}'`;
  }

  /** E0959's help */
  static floatNarrowingHelp(): string {
    return "Write the conversion as a cast, which rounds to the nearest f32: (f32)value";
  }
}

export default ConversionText;
