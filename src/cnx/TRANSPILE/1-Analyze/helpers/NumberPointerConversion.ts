import DeclaredTypeInfo from "../../../PARSE/3-Declare/DeclaredTypeInfo";
import CPointerParameter from "../../../utils/CPointerParameter";
import DeclaredPointer from "../../../utils/DeclaredPointer";
import NullableCPointer from "../../../utils/NullableCPointer";
import CCallee from "./CCallee";
import ConversionText from "./ConversionText";
import HeaderVariable from "./HeaderVariable";
import type IHeldPointer from "../types/IHeldPointer";
import OperandTyper from "../../../utils/OperandTyper";
import type IOperandType from "../../../types/IOperandType";
import type TEssentialCategory from "../../../types/TEssentialCategory";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";
import type ISourceSite from "../../../types/ISourceSite";

/** The category of each literal the typer reads, by its form */
const LITERAL_CATEGORY: Readonly<
  Record<
    Extract<IOperandType["form"], { kind: "literal" }>["literal"],
    TEssentialCategory
  >
> = {
  integer: "signed",
  float: "floating",
  bool: "boolean",
  char: "character",
};

const NULL_HELP =
  "cnx creates no null pointer (ADR-046). Take the handle from the C function that returns one, inside a function; where a C function takes a null pointer, call it from a C wrapper.";

const NUMBER_HELP =
  "A number converts to no pointer (ADR-024). Pass an object of the type the pointer points to, or a handle a C function returned.";

const COMPARED_HELP =
  "A handle cnx holds is never null (ADR-046): cnx makes none. Where a C function may give a null pointer, call it from a C wrapper that checks.";

const NULLABLE_COMPARED_HELP = "Compare it with C_NULL (ADR-046).";
const HEADER_COMPARED_HELP =
  "A header's pointer is C's: cnx creates no null pointer to compare it with (ADR-046). Where it may be null, check it in a C wrapper.";

const HANDLE_HELP =
  "A pointer converts to no number (ADR-024). Where C needs a pointer as a number, do it in a C wrapper.";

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
      const form = NumberPointerConversion.literalForm(value.literalKind);
      return form === null
        ? null
        : ConversionText.numberName(LITERAL_CATEGORY[form]);
    }
    // A negated literal, `-5`, is a literal the typer reads through its
    // minus: its category is the place's to give, as a literal's is (#1498)
    if (typed?.form.kind === "literal") {
      return ConversionText.numberName(LITERAL_CATEGORY[typed.form.literal]);
    }
    if (typed !== null) {
      // An array is no number: C passes it as a pointer to its first element
      if (typed.dimensions.length > 0) return null;
      return ConversionText.numberName(
        typed.category,
        typed.bitmapTypeName !== null,
      );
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

  /**
   * The C pointer a value holds, as a message names it: a handle, a cnx
   * variable C holds through a pointer, or a header variable C spells with a
   * `*`. Null for anything else.
   */
  static heldPointer(
    value: TExpression,
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): IHeldPointer | null {
    const handle = NumberPointerConversion.handleOf(typed, context);
    if (value.kind !== "identifier") {
      return handle === null
        ? NumberPointerConversion.returnedPointer(value, context)
        : { text: `${handle} handle`, declared: handle, holder: "cnx" };
    }
    const nullable = NullableCPointer.hasPrefix(value.name);
    if (handle !== null) {
      const holder = nullable ? "nullable" : "cnx";
      return { text: `${handle} handle`, declared: handle, holder };
    }
    if (typed === null) {
      return NumberPointerConversion.headerPointer(value, context);
    }
    const held = NumberPointerConversion.declaredPointer(typed, context);
    return held === null
      ? null
      : { ...held, holder: nullable ? "nullable" : "cnx" };
  }

  /**
   * A cnx variable C holds through a pointer though its type does not say
   * so: ADR-046's `FILE c_file <- fopen(...)`, or one a C function returning
   * `T*` initializes. The one answer its declaration was emitted from.
   */
  static declaredPointer(
    typed: IOperandType,
    context: IAnalysisContext,
  ): Omit<IHeldPointer, "holder"> | null {
    if (typed.dimensions.length > 0) return null;
    const info = DeclaredTypeInfo.of(
      typed.binding,
      context.symbols,
      context.symbolTable,
      null,
    );
    // As the declaration spells it: `FILE`, not the struct C names it by
    return info?.isPointer === true && info.isString !== true
      ? { text: `${info.baseType} pointer`, declared: info.baseType }
      : null;
  }

  /**
   * A call to a C function that returns a pointer, which the typer leaves
   * untyped as it does a header variable: `dev_open()` for `Dev *dev_open(void)`.
   * Null unless every overload the call can reach returns one.
   */
  private static returnedPointer(
    value: TExpression,
    context: IAnalysisContext,
  ): IHeldPointer | null {
    const callee = CCallee.of(value, context);
    if (callee === null) return null;
    const returned = CCallee.reachable(callee).map(
      (signature) => signature.returnType,
    );
    const first = returned[0] ?? null;
    if (first === null || returned.some((type) => type !== first)) return null;
    return CPointerParameter.isPointer(first, context.symbolTable)
      ? {
          text: `C pointer (${first.trim()})`,
          declared: callee.name,
          holder: "header",
        }
      : null;
  }

  /** A header variable C spells with a `*`, which the typer leaves untyped */
  private static headerPointer(
    value: Extract<TExpression, { kind: "identifier" }>,
    context: IAnalysisContext,
  ): IHeldPointer | null {
    const variable = HeaderVariable.named(value, context);
    if (variable === null) return null;
    return CPointerParameter.isPointer(variable.type, context.symbolTable)
      ? {
          text: `C pointer (${variable.type.trim()})`,
          declared: variable.name,
          holder: "header",
        }
      : null;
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

  /**
   * The C pointer a place holds, as a message names it: a handle
   * (`Dev handle`), or a variable C holds through a pointer though cnx
   * spells its type without one (`uint8_t pointer`, #895 and ADR-046).
   * Null for every other place, a number's included.
   */
  static pointerPlace(
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): Omit<IHeldPointer, "holder"> | null {
    const handle = NumberPointerConversion.handleOf(typed, context);
    if (handle !== null) return { text: `${handle} handle`, declared: handle };
    return typed === null
      ? null
      : NumberPointerConversion.declaredPointer(typed, context);
  }

  /** How a message says a value lands at a place: `written where a Dev handle goes` */
  static writtenAt(place: string): string {
    return `written where a ${place} goes`;
  }

  /**
   * E0969: a number where C takes a pointer; `where` says how it got there,
   * as `writtenAt` or a C pointer parameter's phrase does, and `declaredAt`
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

  /**
   * E0969: a C pointer where cnx takes a number of type `numberType`; `held`
   * is `heldPointer`'s phrase
   */
  static handleAtNumber(
    value: TExpression,
    held: string,
    numberType: string,
    declaredAt: ISourceSite | undefined,
  ): IBaseAnalysisError {
    return {
      code: "E0969",
      span: value.span,
      message: `'${value.written}' is a ${held}, written where a ${numberType} goes; cnx makes no number from a pointer`,
      helpText: HANDLE_HELP,
      declaredAt,
    };
  }

  /**
   * E0969: a number compared with a C pointer. `0` is C's null check, which
   * cnx spells `c_handle = C_NULL` (ADR-046)
   */
  static numberComparedWithPointer(
    value: TExpression,
    number: string,
    held: IHeldPointer,
    declaredAt: ISourceSite | undefined,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    const isNull = NumberPointerConversion.isZero(value, context);
    const nullHelp = NumberPointerConversion.comparedHelp(held);
    return {
      code: "E0969",
      span: value.span,
      message: isNull
        ? `'${value.written}' is C's null pointer, compared with a ${held.text}; cnx does not create a null pointer`
        : `'${value.written}' is ${number}, compared with a ${held.text}; cnx compares no pointer with a number`,
      helpText: isNull ? nullHelp : NUMBER_HELP,
      declaredAt,
    };
  }

  /** How a null comparison is written, by who holds the pointer */
  private static comparedHelp(held: IHeldPointer): string {
    switch (held.holder) {
      case "nullable":
        return NULLABLE_COMPARED_HELP;
      case "header":
        return HEADER_COMPARED_HELP;
      default:
        return COMPARED_HELP;
    }
  }

  /**
   * The form the typer reads a literal as, by how it is written; null for a
   * literal that is no number
   */
  private static literalForm(
    kind: Extract<TExpression, { kind: "literal" }>["literalKind"],
  ): keyof typeof LITERAL_CATEGORY | null {
    switch (kind) {
      // C_NULL is ADR-046's, and a string is E0914's
      case "null":
      case "string":
        return null;
      case "float":
      case "suffixedFloat":
        return "float";
      case "char":
        return "char";
      case "true":
      case "false":
        return "bool";
      default:
        return "integer";
    }
  }
}

export default NumberPointerConversion;
