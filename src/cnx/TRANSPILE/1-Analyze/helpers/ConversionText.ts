/**
 * The words of ADR-024's conversion diagnostics, held once for every rule
 * that reports one (#1498): E0945, a value of another essential type
 * category; E0891, a floating value converted to an integer; E0869, an
 * integer narrowed or its sign changed; E0959, an `f64` converted to `f32`.
 * Each rule decides which pair it reports; how the pair is worded is here,
 * so one code reads the same whichever rule found it.
 */

import type TEssentialCategory from "../../../types/TEssentialCategory";

/**
 * How a message names a value of each essential category: the one table, so
 * a category added names itself everywhere at once (#1498 review).
 * `category` is E0945's, which turns on the category itself, so a signed and
 * an unsigned integer differ there ("a signed integer value"). `number` is
 * what a number is called where it meets no number -- a C pointer (E0969), a
 * struct (E0971), a string (E0914) -- where its sign is beside the point; a
 * value of no category is no number there.
 */
const CATEGORY_NAMES: Readonly<
  Record<TEssentialCategory, { category: string; number: string | null }>
> = {
  signed: { category: "a signed integer", number: "an integer" },
  unsigned: { category: "an unsigned integer", number: "an integer" },
  floating: { category: "a floating", number: "a float" },
  boolean: { category: "a bool", number: "a bool" },
  enum: { category: "an enum", number: "an enum value" },
  character: { category: "a character", number: "a character" },
  none: { category: "an untyped", number: null },
};

/** What each constant is called (ADR-058 lengths, header macros) */
const CONSTANT_NAMES = {
  length: "a length",
  integerMacro: "an integer macro",
} as const;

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

  /** Which of `categoryHelp`'s places a value lands in */
  static placeKind(
    intoBool: boolean,
    intoBitmap: boolean,
  ): "bool" | "bitmap" | "number" {
    if (intoBool) return "bool";
    return intoBitmap ? "bitmap" : "number";
  }

  /**
   * E0945's help for any pair, each a route that compiles: a bitmap into a
   * bool says what makes it true; a value into a bitmap is an integer
   * first, but a bool, which casts to none, names its number; any other
   * pair is as `intoIntegerHelp` says, or a cast
   */
  static categoryHelp(
    category: TEssentialCategory,
    fromBitmap: boolean,
    place: "bool" | "bitmap" | "number",
    asNumber: string,
  ): string {
    if (place === "bool") {
      return fromBitmap
        ? "A bitmap is not a bool (ADR-034); say what makes it true: value != 0"
        : "A number is not a bool (ADR-024); say what makes it true: value != 0";
    }
    if (place === "bitmap" && category !== "boolean") {
      return ConversionText.intoBitmapHelp(false);
    }
    return (
      (fromBitmap
        ? null
        : ConversionText.intoIntegerHelp(category, asNumber)) ??
      `Write the conversion as a cast: ${asNumber} (ADR-024)`
    );
  }

  /**
   * The help for a value that is no integer where a whole bitmap goes: a
   * floating value converts to one with a saturating cast
   */
  static intoBitmapHelp(fromFloating: boolean): string {
    const convert = fromFloating
      ? "convert the value to one first, with a cast, which saturates"
      : "cast the value to an unsigned integer first";
    return `A bitmap takes only an integer, which supplies each field's bits (ADR-034): ${convert}`;
  }

  /**
   * E0869's help for a bitmap into a narrower or a signed integer: a bitmap
   * takes no bit index, so it is stored in its backing integer, which the
   * integer rules then convert
   */
  /**
   * E0869's help for an integer that narrows: an extraction already says
   * which bits, so it must take fewer of them; any other value says which
   * bits it means with an extraction
   */
  static narrowingHelp(
    verb: "assign" | "cast",
    extraction: boolean,
    bits: number,
  ): string {
    return extraction
      ? `Extract no more bits than the target holds: [start, ${bits}]`
      : `Use bit indexing to say which bits you mean: ${ConversionText.subject(verb)}[0, ${bits}]`;
  }

  /** E0869's help for an integer that changes sign */
  static signChangeHelp(verb: "assign" | "cast", bits: number): string {
    return `Use bit indexing to reinterpret the bits explicitly: ${ConversionText.subject(verb)}[0, ${bits}]`;
  }

  /** What a help calls the value: a cast's operand is an expression */
  private static subject(verb: "assign" | "cast"): string {
    return verb === "cast" ? "expr" : "value";
  }

  static fromBitmapHelp(backing: string): string {
    return `A bitmap converts as the unsigned integer that holds it, and takes no bit index (ADR-034): store it in ${backing} first, then convert that`;
  }

  /** E0945's name for a category, or for a bitmap, which ADR-034 names */
  static categoryName(category: TEssentialCategory, bitmap = false): string {
    return bitmap ? "a bitmap" : CATEGORY_NAMES[category].category;
  }

  /**
   * What a number of a category, or a bitmap, is called where it meets no
   * number; null for a value of no category
   */
  static numberName(
    category: TEssentialCategory,
    bitmap = false,
  ): string | null {
    return bitmap ? "a bitmap" : CATEGORY_NAMES[category].number;
  }

  /** What a constant is called where it meets a place of another category */
  static constantName(source: "length" | "integerMacro"): string {
    return CONSTANT_NAMES[source];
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

  /** E0959 for an operation evaluated at `f32` with an `f64` operand */
  static floatOperandNarrowing(written: string): string {
    return `Cannot evaluate an f64 operand at f32 (MISRA C:2012 Rule 10.3): '${written}'`;
  }

  /** E0959's help for an operand */
  static floatOperandNarrowingHelp(): string {
    return "The operation runs at f32 (ADR-024). Cast the f64 operand, which rounds it to the nearest f32: (f32)operand";
  }

  /** E0959's help */
  static floatNarrowingHelp(): string {
    return "Write the conversion as a cast, which rounds to the nearest f32: (f32)value";
  }
}

export default ConversionText;
