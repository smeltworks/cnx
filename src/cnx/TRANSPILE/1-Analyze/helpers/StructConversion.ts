import BindingSite from "../../../utils/BindingSite";
import DeclaredTypeFacts from "../../../utils/DeclaredTypeFacts";
import OperandTyper from "../../../utils/OperandTyper";
import type IOperandType from "../../../types/IOperandType";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";
import NumberPointerConversion from "./NumberPointerConversion";

const INTO_HELP =
  "A struct holds only a struct of its own type (ADR-024): write its fields, as `{ x: 1, y: 2 }`, or copy a struct of the same type.";

const OUT_OF_HELP =
  "A struct converts to no other type (ADR-024): read the field you mean, as `point.x`.";

const CAST_HELP =
  "A cast converts a number (ADR-024); no cast makes a struct. Write its fields, as `{ x: 1, y: 2 }`.";

const COMPARED_HELP =
  "C compares no struct (ADR-024): compare the fields you mean, as `p.x = q.x`.";

/**
 * E0971 (ADR-024, #2602): a struct and a value of any other type never
 * convert into each other, with or without a cast, and C compares no struct.
 * C has no conversion to or from a struct type: `Point p = 5;`,
 * `uint32_t n = point;` and `Other b = point;` are constraint violations it
 * rejects, a cast names a scalar type only (C11 6.5.4p2), and `==` takes no
 * struct (6.5.9p2). A struct is a cnx struct or one a C header declares, by
 * the name 2.1 settled for it, so a header's typedef and its tag are one
 * struct. A C++ class is not judged: a constructor or a conversion operator
 * of its own may convert, which cnx does not read.
 *
 * The one judgment of the value and the one message for each place a value
 * lands -- an initializer, an assignment, a return, an argument, a field and
 * an element (`IntegerConversionAnalyzer`) -- for a cast, for an equality,
 * and for an array's elements (`WholeArrayValueAnalyzer`, E0866). Each error
 * is about the struct's declaration.
 */
class StructConversion {
  /**
   * The struct a value or a place is, by the name 2.1 settled for it. Null
   * for any other type, an array of structs, a bitmap, a C++ class, and a
   * variable C holds through a pointer though cnx spells it as the struct
   * (`Full held <- full_get();` is a `Full*`, #895): a pointer goes into
   * it, and it is a pointer where it is read.
   */
  static structOf(
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): string | null {
    const name = typed?.typeName ?? null;
    if (typed === null || name === null) return null;
    if (typed.dimensions.length > 0) return null;
    if (NumberPointerConversion.declaredPointer(typed, context) !== null) {
      return null;
    }
    // `isStruct` counts a bitmap, which C passes as a struct is passed. Asked
    // of the name, since a whole-bitmap operation's result is typed by the
    // bitmap's name and is not itself a whole bitmap value (#2583)
    if (context.symbols.knownBitmaps.has(name)) return null;
    const cpp = context.symbolTable.getCppSymbol(name);
    if (cpp?.kind === "class" || cpp?.kind === "struct") return null;
    return DeclaredTypeFacts.isStruct(
      context.symbols,
      context.symbolTable,
      name,
    )
      ? name
      : null;
  }

  /**
   * E0971 for a value `name` names -- another struct, a number, a string, a
   * pointer -- where the struct `struct` goes (`TypeFit` decides the pair)
   */
  static intoStruct(
    leaf: TExpression,
    struct: string,
    name: string,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    return {
      code: "E0971",
      span: leaf.span,
      message: `'${leaf.written}' is ${name}, written where a struct ${struct} goes; a struct holds only a struct of its own type`,
      helpText: INTO_HELP,
      declaredAt: BindingSite.ofCName(struct, context),
    };
  }

  /**
   * E0971 for the struct `struct` where a `place` goes: a number's type, or
   * a pointer as `NumberPointerConversion` names it (`TypeFit` decides it)
   */
  static outOfStruct(
    leaf: TExpression,
    struct: string,
    place: string,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    return {
      code: "E0971",
      span: leaf.span,
      message: `'${leaf.written}' is a struct ${struct}, written where a ${place} goes; a struct converts to no other type`,
      helpText: OUT_OF_HELP,
      declaredAt: BindingSite.ofCName(struct, context),
    };
  }

  /**
   * How a message names a value that is not the place's struct: another
   * struct, a string, a pointer it holds, or a number; null when cnx cannot
   * name it, and then no struct rule judges it
   */
  static valueName(
    struct: string | null,
    string: boolean,
    pointer: string | null,
    number: string | null,
  ): string | null {
    if (struct !== null) return `a struct ${struct}`;
    if (string) return "a string";
    if (pointer !== null) return `a ${pointer}`;
    return number;
  }

  /** E0971 for a cast to a struct type, whatever it casts; null for any other cast */
  static castToStruct(
    cast: Extract<TExpression, { kind: "cast" }>,
    typed: IOperandType,
    context: IAnalysisContext,
  ): IBaseAnalysisError | null {
    const struct = StructConversion.structOf(typed, context);
    if (struct === null) return null;
    return {
      code: "E0971",
      span: cast.span,
      message: `'${cast.written}' casts to the struct ${struct}; a cast converts only between numbers`,
      helpText: CAST_HELP,
      declaredAt: BindingSite.ofCName(struct, context),
    };
  }

  /**
   * E0971 for `left operator right` when either side is a struct: C
   * compares no struct, so `p = q` and `p = 5` are each one error, at the
   * first struct
   */
  static compared(
    left: TExpression,
    operator: string,
    right: TExpression,
    context: IAnalysisContext,
  ): IBaseAnalysisError | null {
    for (const side of [left, right]) {
      const typed = OperandTyper.typeOf(side, context);
      const struct = StructConversion.structOf(typed, context);
      if (struct === null) continue;
      return {
        code: "E0971",
        span: side.span,
        message: `'${side.written}' is a struct ${struct}, compared with '${operator}'; C compares no struct`,
        helpText: COMPARED_HELP,
        declaredAt: BindingSite.ofCName(struct, context),
      };
    }
    return null;
  }
}

export default StructConversion;
