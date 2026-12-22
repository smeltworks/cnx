import BindingSite from "../../../utils/BindingSite";
import BitFieldText from "../../../utils/BitFieldText";
import IntegerConversion from "../../../utils/IntegerConversion";
import NumberPlace from "../../../utils/NumberPlace";
import BitmapBacking from "../../../utils/BitmapBacking";
import invariant from "../../../utils/invariant";
import CallbackConversion from "./CallbackConversion";
import ConversionText from "./ConversionText";
import EnumConversion from "./EnumConversion";
import NumberPointerConversion from "./NumberPointerConversion";
import StringConversion from "./StringConversion";
import StructConversion from "./StructConversion";
import TypeText from "../../../utils/TypeText";
import type IOperandType from "../../../types/IOperandType";
import type IIntegerSource from "../../../types/IIntegerSource";
import type TEssentialCategory from "../../../types/TEssentialCategory";
import type TTypeAssignmentValue from "../../../types/TTypeAssignmentValue";
import type TTypeAssignmentVerdict from "../../../types/TTypeAssignmentVerdict";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";
import type ITypeAssignmentReport from "../types/ITypeAssignmentReport";

/**
 * Why no conversion exists between one value and its place. A cast to a
 * struct is the cast's error, reported once for the cast
 * (`StructConversion.castToStruct`), not once for each value it casts
 */
type TValueNoConversion = Exclude<
  Extract<TTypeAssignmentVerdict, { kind: "noConversion" }>["reason"],
  "castToStruct"
>;

/** Why a conversion exists only written as a cast */
type TNeedsCast = Extract<
  TTypeAssignmentVerdict,
  { kind: "needsCast" }
>["reason"];

/** A conversion only a cast may make, as its message words it */
interface INeedsCastMessage {
  readonly written: string;
  /** The value's type; null for a constant, which only a category reaches */
  readonly valueType: IOperandType | null;
  /** What the value is called: "an enum", "an integer macro" */
  readonly valueName: string;
  readonly valueCategory: TEssentialCategory;
  /** The integer rule says "assign" for an argument and a return too */
  readonly verb: "assign" | "cast";
  /** The place as the message names it: a type, or "a 4-bit field" */
  readonly placeText: string;
  /**
   * The integer type a number place holds, as the integer rules name it:
   * cnx's spelling, a C typedef's or a field's included (`u8`, not
   * `uint8_t` or "a 4-bit field")
   */
  readonly integerName: string;
  /** The cast that makes a value the place's number: `(u8)value` */
  readonly asNumber: string;
  readonly intoBool: boolean;
  readonly intoBitmap: boolean;
  /** A bitmap value's backing integer, or null for another value */
  readonly backing: string | null;
  /** The bits an integer place holds, a field's own; null for no integer's */
  readonly placeBits: number | null;
}

/** What E0978 says of a pair between which no conversion exists */
interface IUnconvertible {
  readonly what: string;
  readonly why: string;
  readonly help: string;
}

/**
 * The errors `ValidTypeAssignment` and `ValidTypeCast` verdicts name
 * (#1498), each in the words its rule's other sites use. Every rule that
 * asks either check reports through here, so one verdict is never worded
 * two ways. Each verdict carries the facts its message names, so a missing
 * one is a defect in the check.
 */
class TypeAssignmentErrors {
  static ofNoConversion(
    reason: TValueNoConversion,
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    return TypeAssignmentErrors.NO_CONVERSION[reason](report, context);
  }

  /**
   * A conversion only a cast may make, in the words every rule that reports
   * its code uses (`ConversionText`)
   */
  static ofNeedsCast(
    reason: TNeedsCast,
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    const value = report.value;
    const place = TypeAssignmentErrors.required(report.place);
    const valueType = value.kind === "typed" ? value.type : null;
    invariant(
      valueType !== null ||
        (value.kind === "constant" && reason === "category"),
      "only a typed value, or a constant's category, needs a cast",
    );
    const bitmap = valueType?.bitmapTypeName ?? null;
    // An integer or a bool place is named as the type it holds (`u8` for a
    // `uint8_t`, `bool` for a C typedef of one), a field narrower than that
    // by its bits
    const named =
      NumberPlace.holdsInteger(place) ||
      (place.category === "boolean" && place.bitmapTypeName === null)
        ? (NumberPlace.typeNameOf(place) ?? report.placeText)
        : report.placeText;
    const text = TypeAssignmentErrors.NEEDS_CAST[reason]({
      written: report.written,
      valueType,
      valueName: TypeAssignmentErrors.valueName(value),
      // A constant is a number, of no category
      valueCategory: valueType?.category ?? "none",
      verb: report.verb === "cast" ? "cast" : "assign",
      placeText: BitFieldText.placeName(named, place.bitWidth),
      integerName: named,
      asNumber: BitFieldText.castTo(named, place.bitWidth),
      intoBool: place.category === "boolean",
      intoBitmap: place.bitmapTypeName !== null,
      placeBits: IntegerConversion.placeOf(place)?.width ?? null,
      backing:
        bitmap === null
          ? null
          : BitmapBacking.integerOf(bitmap, context.symbols.bitmapBackingType)
              .typeName,
    });
    return {
      code: text.code,
      span: report.leaf.span,
      declaredAt: BindingSite.ofOperands([report.leaf], context),
      message: text.message,
      helpText: text.help,
    };
  }

  /**
   * E0866: a whole array of another shape or element type than its place's,
   * passed for a parameter or copied into any other place (ADR-014, ADR-035)
   */
  private static arrayCopy(
    report: ITypeAssignmentReport,
    given: string,
    taken: string,
    what: string,
    help: { readonly parameter: string; readonly copy: string },
  ): IBaseAnalysisError {
    const into = TypeAssignmentErrors.required(report.facts.place.wholeArray);
    return {
      code: "E0866",
      span: report.leaf.span,
      message:
        into === "parameter"
          ? `An array of ${what}${given} is passed for a parameter of ${what}${taken}`
          : `An array of ${what}${given} is copied into a ${into} of ${what}${taken}`,
      helpText: into === "parameter" ? help.parameter : help.copy,
    };
  }

  /** The type of a value the check typed */
  private static typed(report: ITypeAssignmentReport): IOperandType {
    invariant(report.value.kind === "typed", "a typed value");
    return report.value.type;
  }

  /**
   * What a value that needs a cast is called. A typed value of no category
   * needs one only as an integer literal does, into a bool
   */
  private static valueName(value: TTypeAssignmentValue): string {
    if (value.kind === "constant") {
      return ConversionText.constantName(value.source);
    }
    invariant(value.kind === "typed", "a typed value or a constant");
    const type = value.type;
    if (type.bitmapTypeName === null && type.category === "none") {
      return "an integer literal";
    }
    return ConversionText.categoryName(
      type.category,
      type.bitmapTypeName !== null,
    );
  }

  /** A bitmap converts as the integer that holds it (ADR-034) */
  private static fromBitmap(
    message: INeedsCastMessage,
    wording: (verb: "assign" | "cast", from: string, into: string) => string,
  ): { code: string; message: string; help: string } {
    return {
      code: "E0869",
      message: wording(
        message.verb,
        TypeAssignmentErrors.required(message.valueType).typeName ?? "",
        message.placeText,
      ),
      help: ConversionText.fromBitmapHelp(
        TypeAssignmentErrors.required(message.backing),
      ),
    };
  }

  /**
   * The integer a value that narrows or changes sign converts as: a cast
   * judges only an operand's own type (ADR-024)
   */
  private static integerSource(message: INeedsCastMessage): IIntegerSource {
    return TypeAssignmentErrors.required(
      IntegerConversion.sourceOf(
        TypeAssignmentErrors.required(message.valueType),
        message.verb === "assign",
      ),
    );
  }

  /** A fact the verdict's reason says is there */
  private static required<T>(fact: T | null): T {
    invariant(
      fact !== null,
      "a type-assignment verdict gave a reason its facts do not hold",
    );
    return fact;
  }

  /** E0978: between the two no conversion exists */
  private static unconvertible(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
    text: IUnconvertible,
  ): IBaseAnalysisError {
    const preposition =
      report.verb === "assign" || report.verb === "cast" ? "to" : "as";
    return {
      code: "E0978",
      span: report.leaf.span,
      declaredAt: BindingSite.ofOperands([report.leaf], context),
      message: `Cannot ${report.verb} ${text.what} ${preposition} ${report.placeText}: ${text.why}`,
      helpText: text.help,
    };
  }

  private static readonly NO_CONVERSION: Readonly<
    Record<
      TValueNoConversion,
      (
        report: ITypeAssignmentReport,
        context: IAnalysisContext,
      ) => IBaseAnalysisError
    >
  > = {
    functionIntoValue: (report, context) =>
      TypeAssignmentErrors.unconvertible(report, context, {
        what: `function '${report.written}'`,
        why: "a function is not a value of any other type (ADR-029)",
        // No argument list: a function value's arity is not one fact (a C++
        // overload set has several), and `drv.read()` for `float
        // (*read)(int32_t channel)` was a wrong call (#1498 review)
        help: `Call it with its arguments to use its result: ${report.written}(...)`,
      }),
    valueIntoFunction: (report, context) =>
      TypeAssignmentErrors.unconvertible(report, context, {
        what: `'${report.written}'`,
        why: "a place of a function type takes only a function (ADR-029)",
        help: "Name a function with the signature the place takes",
      }),
    arrayIntoNumber: (report, context) =>
      TypeAssignmentErrors.unconvertible(report, context, {
        what: `array '${report.written}'`,
        why: "a whole array converts to no single value (ADR-024)",
        help: `Name one element: ${report.written}[index]`,
      }),
    castStringToNumber: (report, context) =>
      TypeAssignmentErrors.unconvertible(report, context, {
        what: `string '${report.written}'`,
        why: "a cast converts a number, and a string is not one (ADR-024)",
        help: report.written.startsWith('"')
          ? "Write the character as a character literal, as 'a'"
          : `Read one character: ${report.written}[index]`,
      }),
    castToString: (report, context) =>
      TypeAssignmentErrors.unconvertible(report, context, {
        what: `'${report.written}'`,
        why: "a cast converts a number, and makes no string (ADR-024, ADR-045)",
        help: "Assign the value to a string<N> instead of casting it",
      }),
    arrayShape: (report) => {
      const shape = (sizes: ReadonlyArray<number | string>): string =>
        sizes.map((size) => `[${size}]`).join("");
      return TypeAssignmentErrors.arrayCopy(
        report,
        shape(
          report.comparedShape ?? TypeAssignmentErrors.typed(report).dimensions,
        ),
        shape(TypeAssignmentErrors.required(report.place).dimensions),
        "shape ",
        {
          parameter:
            "Pass an array of the parameter's shape, or write its elements as a list (ADR-014).",
          copy: "Copy an array of the same shape, or write its elements as a list (ADR-035).",
        },
      );
    },
    arrayElement: (report) =>
      TypeAssignmentErrors.arrayCopy(
        report,
        // A header's element no reading names, `int *slots[2]`'s, has no
        // spelling the typer keeps (#1498 review: formatting it crashed)
        TypeAssignmentErrors.typed(report).typeName ??
          TypeAssignmentErrors.typed(report).cType ??
          "a C type cnx does not read",
        TypeText.withoutDimensions(report.placeText),
        "",
        {
          parameter:
            "Pass an array of the parameter's element type; an array is passed by reference and is not converted (ADR-014).",
          copy: "Copy an array of the same element type; an array's elements are not converted (ADR-035).",
        },
      ),
    otherSignature: (report, context) =>
      CallbackConversion.otherSignature(report, context),
    nominalCallback: (report, context) =>
      CallbackConversion.nominalCallback(report, context),
    numberIntoPointer: (report, context) => {
      const pointer = TypeAssignmentErrors.required(report.facts.place.pointer);
      return NumberPointerConversion.numberAtPointer(
        report.leaf,
        TypeAssignmentErrors.required(report.facts.value.numberName),
        pointer.landsAs,
        BindingSite.ofCName(
          pointer.declared,
          context,
          pointer.declaredKind ?? undefined,
        ),
        context,
      );
    },
    pointerIntoNumber: (report, context) => {
      const pointer = TypeAssignmentErrors.required(report.facts.value.pointer);
      return NumberPointerConversion.handleAtNumber(
        report.leaf,
        pointer.text,
        TypeAssignmentErrors.required(report.facts.place.numberType),
        BindingSite.ofCName(pointer.declared, context),
      );
    },
    valueIntoStruct: (report, context) => {
      const value = report.facts.value;
      return StructConversion.intoStruct(
        report.leaf,
        TypeAssignmentErrors.required(report.facts.place.struct),
        TypeAssignmentErrors.required(
          StructConversion.valueName(
            value.struct,
            value.isString === true,
            value.pointer?.text ?? null,
            value.numberName,
          ),
        ),
        context,
      );
    },
    structIntoScalar: (report, context) =>
      StructConversion.outOfStruct(
        report.leaf,
        TypeAssignmentErrors.required(report.facts.value.struct),
        report.facts.place.pointer?.text ??
          TypeAssignmentErrors.required(report.facts.place.numberType),
        context,
      ),
    valueIntoEnum: (report, context) =>
      EnumConversion.intoEnum(
        report.leaf,
        report.facts.value.enumValue,
        TypeAssignmentErrors.required(report.facts.place.enumType),
        context,
      ),
    valueIntoString: (report) =>
      StringConversion.intoString(report.leaf, report.placeText),
    stringIntoNumber: (report) =>
      StringConversion.stringAtNumber(report.leaf, report.placeText),
  };

  /** The code and words of each conversion only a cast may make */
  private static readonly NEEDS_CAST: Readonly<
    Record<
      TNeedsCast,
      (message: INeedsCastMessage) => {
        code: string;
        message: string;
        help: string;
      }
    >
  > = {
    category: (message) => ({
      code: "E0945",
      message: ConversionText.category(
        message.valueName,
        message.placeText,
        message.written,
      ),
      help: ConversionText.categoryHelp(
        message.valueCategory,
        message.backing !== null,
        ConversionText.placeKind(message.intoBool, message.intoBitmap),
        message.asNumber,
      ),
    }),
    floatToInteger: (message) => {
      const into = message.intoBitmap ? message.placeText : message.integerName;
      return {
        code: "E0891",
        message: ConversionText.floatToInteger(
          TypeAssignmentErrors.required(message.valueType).typeName ?? "",
          into,
        ),
        help: message.intoBitmap
          ? ConversionText.intoBitmapHelp(true)
          : ConversionText.floatToIntegerHelp(into),
      };
    },
    narrowing: (message) => {
      if (message.backing !== null) {
        return TypeAssignmentErrors.fromBitmap(
          message,
          ConversionText.narrowing,
        );
      }
      const source = TypeAssignmentErrors.integerSource(message);
      return {
        code: "E0869",
        message: ConversionText.narrowing(
          message.verb,
          source.name,
          message.placeText,
        ),
        help: message.intoBool
          ? "Extract one bit, [start, 1], or say what makes it true: value != 0"
          : ConversionText.narrowingHelp(
              message.verb,
              source.signed === null,
              TypeAssignmentErrors.required(message.placeBits),
            ),
      };
    },
    signChange: (message) => {
      if (message.backing !== null) {
        return TypeAssignmentErrors.fromBitmap(
          message,
          ConversionText.signChange,
        );
      }
      const source = TypeAssignmentErrors.integerSource(message);
      return {
        code: "E0869",
        message: ConversionText.signChange(
          message.verb,
          source.name,
          message.placeText,
        ),
        // No wider than the source, or the extraction is out of bounds
        help: ConversionText.signChangeHelp(
          message.verb,
          Math.min(
            source.width,
            TypeAssignmentErrors.required(message.placeBits),
          ),
        ),
      };
    },
    floatNarrowing: (message) => ({
      code: "E0959",
      message: ConversionText.floatNarrowing(message.written),
      help: ConversionText.floatNarrowingHelp(),
    }),
    floatOperandNarrowing: (message) => ({
      code: "E0959",
      message: ConversionText.floatOperandNarrowing(message.written),
      help: ConversionText.floatOperandNarrowingHelp(),
    }),
  };
}

export default TypeAssignmentErrors;
