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
import ConstantDiagnostics from "./helpers/ConstantDiagnostics";
import TypeCheckUtils from "../../utils/TypeCheckUtils";
import StaticInitializers from "./helpers/StaticInitializers";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IStaticInitializerError from "./types/IStaticInitializerError";
import type IStaticValue from "./types/IStaticValue";

class StaticInitializerAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  public analyze(
    program: IProgramSyntax,
    valuePositions: IValuePositions,
    wholeBitmap: IWholeBitmapOperations,
  ): IStaticInitializerError[] {
    const errors: IStaticInitializerError[] = [];
    const { program: resolved, sourceFile } = this.context;
    const values = StaticInitializers.values(
      program,
      valuePositions.positions,
    ).flatMap((value) =>
      StaticInitializers.checked(value, wholeBitmap, this.context),
    );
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
    return errors;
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
