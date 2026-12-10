/**
 * #1735: a value in a static-storage initializer that cnx cannot fix at
 * compile time (E0909), or whose arithmetic would clamp or wrap there
 * (E0910, ADR-044 "Values fixed at compile time"). A file-scope or scope
 * variable's initializer is such a value, in C++ as in C: cnx settles it
 * before the program runs. C would reject one it could not settle (C11
 * 6.7.9p4); C++ would initialize it at run time.
 */
import BindingSite from "../../utils/BindingSite";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IValuePositions from "../../types/IValuePositions";
import type IWholeBitmapOperations from "../../types/IWholeBitmapOperations";
import type IUnknownBitmapValue from "./types/IUnknownBitmapValue";
import WholeBitmapOperation from "../../utils/WholeBitmapOperation";
import ConstantDiagnostics from "./helpers/ConstantDiagnostics";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import StaticInitializers from "./helpers/StaticInitializers";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IStaticInitializerError from "./types/IStaticInitializerError";
import type IStaticValue from "./types/IStaticValue";
import type TExpression from "../../types/syntax/TExpression";

class StaticInitializerAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  public analyze(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    wholeBitmap: IWholeBitmapOperations,
    unknownValues: ReadonlyMap<TExpression, IUnknownBitmapValue>,
  ): IStaticInitializerError[] {
    const errors: IStaticInitializerError[] = [];
    for (const placed of StaticInitializers.values(
      program,
      valuePositions.positions,
    )) {
      const reported = errors.length;
      this.checkValues(
        StaticInitializers.checked(placed, wholeBitmap, this.context),
        errors,
      );
      if (errors.length === reported) {
        this.checkUnknown(placed, unknownValues, errors);
      }
    }
    return errors;
  }

  /**
   * E0909 for a value written to a bitmap that the known-bits fold does not
   * know every bit of, in two cases. Its unknown bits reach a field typed by
   * an enum (derived from ADR-034 and the owner's ruling on #2583, what can
   * be detected at compile time is an error): 2.2 would clamp it into the
   * field at run time, by a call, which no static initializer takes (C11
   * 6.7.9p4). Or it does arithmetic that can clamp or wrap (ADR-044, as for
   * a `u8`): cnx cannot check that it does not, and a `+`, `-` or `*` of a
   * bitmap saturates by a call too. Reported only where no operand of the
   * value has its own E0909 or E0910. The reason names the operands the
   * fold knows nothing of, or else the operation whose result it does not
   * know.
   */
  private checkUnknown(
    placed: IStaticValue,
    unknownValues: ReadonlyMap<TExpression, IUnknownBitmapValue>,
    errors: IStaticInitializerError[],
  ): void {
    const value = placed.value;
    const unknown = unknownValues.get(value);
    if (unknown === undefined) return;
    if (!unknown.enumFields && !StaticInitializers.wraps(placed)) return;
    const operator = WholeBitmapOperation.of(value)?.operator;
    // Named once each: `M + M`, or a conditional with `M` in both arms
    const named = [
      ...new Set(
        unknown.unknownOperands.map((operand) => `'${operand.written}'`),
      ),
    ];
    let cause = `cnx does not know the value '${value.written}'`;
    if (named.length > 0 && unknown.unknownOperands[0] !== value) {
      cause = `cnx does not know ${named.join(", ")} in '${value.written}'`;
    } else if (named.length === 0 && operator !== undefined) {
      cause = `cnx does not know the result of '${operator}' in '${value.written}'`;
    }
    const consequence = unknown.enumFields
      ? `so not the bits it puts in the enum-typed fields of '${unknown.bitmap}', which only a clamp at run time could keep to their enums (ADR-034)`
      : `so it cannot check that the arithmetic does not clamp or wrap at the width of '${unknown.bitmap}' (ADR-044)`;
    errors.push({
      code: "E0909",
      span: value.span,
      declaredAt: BindingSite.ofOperands([value], this.context),
      message: `Static initializer must be known at compile time: ${cause}, ${consequence}`,
      helpText:
        "Build it from literals, cnx consts and integer macros cnx can read; a macro cnx cannot read, a '/', '%' or '>>' on one, a shift of the bitmap by its width or more, and a const from another file are not known at compile time",
    });
  }

  /** E0909 and E0910 for each value the evaluator checks */
  private checkValues(
    values: IStaticValue[],
    errors: IStaticInitializerError[],
  ): void {
    const { program: resolved, sourceFile } = this.context;
    for (const value of values) {
      const settled = StaticInitializers.check(value, resolved, sourceFile);
      if (settled?.kind === "overflow") {
        const form = StaticInitializerAnalyzer.overflowForm(
          value,
          settled.typeName,
        );
        errors.push({
          code: "E0910",
          span: value.value.span,
          declaredAt: BindingSite.ofOperands([value.value], this.context),
          message: `Static initializer overflows ${settled.typeName} at compile time: ${StaticInitializerAnalyzer.overflowCause(form, settled.typeName)}`,
          helpText:
            form === "cast" || form === "name"
              ? "Write a value the type holds, or cast to a type wide enough for it"
              : ConstantDiagnostics.OVERFLOW_HELP,
        });
      } else if (
        settled?.kind === "foreign" &&
        settled.why !== "target" &&
        StaticInitializers.wraps(value)
      ) {
        errors.push({
          code: "E0909",
          span: value.value.span,
          declaredAt: BindingSite.ofOperands([value.value], this.context),
          message: `Static initializer must be known at compile time: ${ConstantDiagnostics.why(settled)}, and cnx cannot read its value to check the arithmetic does not clamp or wrap (ADR-044)`,
          helpText:
            "Declare the value in cnx, or #define it as an integer literal cnx can read",
        });
      } else if (
        settled !== null &&
        settled.kind === "notConstant" &&
        StaticInitializers.lacksValue(value, settled)
      ) {
        const why = ConstantDiagnostics.why(settled);
        if (why === null) continue;
        errors.push({
          code: "E0909",
          span: value.value.span,
          declaredAt: BindingSite.ofOperands([value.value], this.context),
          message: `Static initializer must be known at compile time: ${why}`,
          helpText:
            "A file-scope or scope variable's initializer is a value fixed at compile time (ADR-044), in C++ as in C: literals, read-only bindings that are not `volatile` (ADR-064), length properties (.type_byte_length) and casts",
        });
      }
    }
  }

  /**
   * The form whose overflow E0910 names. An operand of a whole-bitmap
   * operation that is a cast to another type than the one that overflows,
   * `(u32)(A - B)` with `u8` operands, overflows in the arithmetic inside
   * it, not in the cast.
   */
  private static overflowForm(value: IStaticValue, typeName: string): string {
    const form = StaticInitializers.formOf(value);
    return form === "cast" &&
      value.bitmapOperand === true &&
      value.typeName !== typeName
      ? "arithmetic"
      : form;
  }

  private static overflowCause(form: string, typeName: string): string {
    if (form === "cast") {
      return `the value cast to ${typeName} does not fit it (ADR-024, ADR-044)`;
    }
    if (form === "name") return "the value does not fit it (ADR-044)";
    return TypeCheckUtils.isFloat(typeName)
      ? "the arithmetic is past its finite range (ADR-044)"
      : ConstantDiagnostics.OVERFLOW_CAUSE;
  }
}

export default StaticInitializerAnalyzer;
