import DeclaredPointer from "../../../utils/DeclaredPointer";
import OperandTyper from "../../../utils/OperandTyper";
import type IOperandType from "../../../types/IOperandType";
import type TEssentialCategory from "../../../types/TEssentialCategory";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";
import type ISourceSite from "../../../types/ISourceSite";

/** How a message names a number by its essential type category */
const NUMBER_NAME: Partial<Record<TEssentialCategory, string>> = {
  signed: "an integer",
  unsigned: "an integer",
  floating: "a float",
  boolean: "a bool",
  character: "a character",
  enum: "an enum value",
};

const NULL_HELP =
  "cnx creates no null pointer (ADR-046). Take the handle from the C function that returns one, inside a function; where a C function takes a null pointer, call it from a C wrapper.";

const NUMBER_HELP =
  "A number converts to no pointer (ADR-024). Pass an object of the type the pointer points to, or a handle a C function returned.";

const HANDLE_HELP =
  "A pointer converts to no number (ADR-024). Where the handle may be null, hold it in a `c_` variable and compare it with C_NULL (ADR-046).";

/**
 * E0969 (ADR-024, ADR-046): a number and a C pointer never convert into each
 * other. cnx holds a C pointer only as a handle a C function returned
 * (ADR-030), and passes an object to a pointer parameter by its address; it
 * makes no pointer from a number and no number from a pointer. `0` is C's
 * null pointer, which cnx does not create, and the message says so.
 *
 * The one judgment of the value and the one message, for each place that
 * meets a pointer: a handle written, returned, passed or cast to
 * (`IntegerConversionAnalyzer`), and a C function's pointer parameter
 * (`CPointerArgumentAnalyzer`).
 */
class NumberPointerConversion {
  /**
   * The values a value lands as: itself, the value it parenthesizes, or each
   * arm of a ternary, since each arm lands where the ternary does
   */
  static landing(value: TExpression): TExpression[] {
    if (value.kind === "parenthesized") {
      return NumberPointerConversion.landing(value.expression);
    }
    if (value.kind === "ternary") {
      return [
        ...NumberPointerConversion.landing(value.whenTrue),
        ...NumberPointerConversion.landing(value.whenFalse),
      ];
    }
    return [value];
  }

  /**
   * How a message names `value` when it is a number -- a literal other than
   * a string, a value of a number's category or a bitmap's, or a constant,
   * such as a header's `#define NONE 0` -- or null
   */
  static numberName(
    value: TExpression,
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): string | null {
    if (value.kind === "literal") {
      return NumberPointerConversion.literalName(value.literalKind);
    }
    if (typed !== null) {
      return typed.bitmapTypeName === null
        ? (NUMBER_NAME[typed.category] ?? null)
        : "a bitmap";
    }
    const folded = OperandTyper.constantResultOf(value, context).kind;
    return folded === "value" || folded === "overflow" ? "an integer" : null;
  }

  /**
   * Whether `value` folds to the integer zero, a header macro's included:
   * the null pointer constant C reads it as, where a pointer goes. `false`
   * is a bool, which C++ converts to no pointer
   */
  private static isZero(
    value: TExpression,
    context: IAnalysisContext,
  ): boolean {
    const folded = OperandTyper.constantResultOf(value, context);
    return (
      folded.kind === "value" &&
      folded.value === 0n &&
      folded.typeName !== "bool"
    );
  }

  /** Whether a typed value or place is a C handle, held through a pointer */
  static handleOf(
    typed: IOperandType | null,
    context: Pick<IAnalysisContext, "symbolTable">,
  ): string | null {
    const name = typed?.typeName ?? null;
    if (name === null || typed!.dimensions.length > 0) return null;
    return DeclaredPointer.isHandleType(name, context.symbolTable)
      ? name
      : null;
  }

  /** How a message says a number lands at a C handle: `written where a Dev handle goes` */
  static atHandle(handle: string): string {
    return `written where a ${handle} handle goes`;
  }

  /**
   * E0969: a number where C takes a pointer; `where` says how it got there,
   * as `atHandle` or a C pointer parameter's phrase does, and `declaredAt`
   * is where C declares the pointer: the handle's type, or the function
   */
  static numberAtPointer(
    value: TExpression,
    number: string,
    where: string,
    declaredAt: ISourceSite | undefined,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    if (NumberPointerConversion.isZero(value, context)) {
      return {
        code: "E0969",
        span: value.span,
        message: `'${value.written}' is C's null pointer, ${where}; cnx does not create a null pointer`,
        helpText: NULL_HELP,
        declaredAt,
      };
    }
    return {
      code: "E0969",
      span: value.span,
      message: `'${value.written}' is ${number}, ${where}; cnx makes no pointer from a number`,
      helpText: NUMBER_HELP,
      declaredAt,
    };
  }

  /** E0969: a handle where cnx takes a number of type `numberType` */
  static handleAtNumber(
    value: TExpression,
    handle: string,
    numberType: string,
    declaredAt: ISourceSite | undefined,
  ): IBaseAnalysisError {
    return {
      code: "E0969",
      span: value.span,
      message: `'${value.written}' is a ${handle} handle, written where a ${numberType} goes; cnx makes no number from a pointer`,
      helpText: HANDLE_HELP,
      declaredAt,
    };
  }

  private static literalName(
    kind: Extract<TExpression, { kind: "literal" }>["literalKind"],
  ): string | null {
    switch (kind) {
      case "string":
        return null;
      case "float":
      case "suffixedFloat":
        return "a float";
      case "char":
        return "a character";
      case "true":
      case "false":
        return "a bool";
      default:
        return "an integer";
    }
  }
}

export default NumberPointerConversion;
