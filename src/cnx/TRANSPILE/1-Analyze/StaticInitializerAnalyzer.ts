/**
 * #1735: a value in a static-storage initializer that cnx cannot fix at
 * compile time (E0909), or whose arithmetic would clamp or wrap there
 * (E0910, ADR-044 "Values fixed at compile time"). A file-scope or scope
 * variable's initializer is such a value, in C++ as in C: cnx settles it
 * before the program runs. C would reject one it could not settle (C11
 * 6.7.9p4); C++ would initialize it at run time.
 */
import BindingSite from "../../utils/BindingSite";
import Evaluated from "../../utils/Evaluated";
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
import type ICheckedStaticValue from "./types/ICheckedStaticValue";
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
      const checked = StaticInitializers.checked(
        placed,
        wholeBitmap,
        this.context,
      );
      this.checkValues(checked, errors);
      if (errors.length === reported) {
        this.checkUnknown(placed.value, unknownValues, errors);
      }
      if (errors.length === reported) {
        // A whole-bitmap operation is checked operand by operand, and no
        // operand is the operation's own arithmetic
        const unchecked = checked
          .map((from) => this.unchecked(placed, from))
          .find((error) => error !== null);
        if (unchecked) errors.push(unchecked);
      }
    }
    for (const value of StaticInitializers.strings(program)) {
      const unnarrowed = this.unnarrowedString(value);
      if (unnarrowed) errors.push(unnarrowed);
    }
    return errors;
  }

  /**
   * E0909 (ADR-044, #2602): a string written to a bounded array in a static
   * initializer. cnx does not read a character, whose value is the execution
   * character set's (#2372), so it cannot check that each lies inside the
   * bounds, and only a narrowing at run time, by a call no static
   * initializer takes (C11 6.7.9p4), could keep it there, the rule
   * `unchecked` applies to a header value.
   */
  private unnarrowedString(value: TExpression): IStaticInitializerError | null {
    const store = Evaluated.boundedStores(this.context).get(value);
    if (store === undefined || value.kind !== "literal") return null;
    return {
      code: "E0909",
      span: value.span,
      declaredAt: store.declaredAt,
      message: `Static initializer must be known at compile time: ${value.text} is a string, whose characters cnx does not read, so it cannot check that they lie inside the bounds of the array it initializes (ADR-044)`,
      helpText:
        "Give the array a list of integers, or write the string to it inside a function, where each character is narrowed",
    };
  }

  /**
   * E0909 (ADR-044): `whole` does arithmetic that can clamp or wrap, or it
   * initializes a bounded place, and `from`, the value itself or a value it
   * settles on, is a header value cnx cannot read, so cnx cannot check that
   * the arithmetic does not, or that the value lies inside the bounds. Only
   * a narrowing at run time could keep it there, by a call no static
   * initializer takes (C11 6.7.9p4), as the owner ruled for a bitmap's
   * enum-typed fields on #2583 (#2602). One test for every static-storage
   * initializer, a bitmap's included: a bitmap's settles on each operand of
   * its whole-bitmap operations, and like any conditional not on the arm a
   * condition cnx knows does not select.
   */
  private unchecked(
    whole: IStaticValue,
    from: ICheckedStaticValue,
  ): IStaticInitializerError | null {
    const { settled } = from;
    if (
      from.unselected ||
      settled?.kind !== "foreign" ||
      settled.why === "target"
    ) {
      return null;
    }
    const wraps = StaticInitializers.wraps(whole);
    if (!wraps && !Evaluated.boundedStores(this.context).has(whole.value)) {
      return null;
    }
    const check = wraps
      ? "the arithmetic does not clamp or wrap"
      : "it lies inside the bounds of the place it initializes";
    return {
      code: "E0909",
      span: whole.value.span,
      declaredAt: BindingSite.ofOperands([whole.value], this.context),
      message: `Static initializer must be known at compile time: ${ConstantDiagnostics.why(settled)}, and cnx cannot read its value to check ${check} (ADR-044)`,
      helpText:
        "Declare the value in cnx, or #define it as an integer literal cnx can read",
    };
  }

  /**
   * E0909 (derived from ADR-034 and the owner's ruling on #2583, what can be
   * detected at compile time is an error): a value written to a bitmap with
   * an enum-typed field whose field bits the known-bits fold does not know.
   * 2.2 would clamp it into the field at run time, by a call, which no
   * static initializer takes (C11 6.7.9p4). Reported only where no operand
   * of the value has its own E0909 or E0910. The reason names the operands
   * the fold knows nothing of, or else the operation whose result it does
   * not know.
   */
  private checkUnknown(
    value: TExpression,
    unknownValues: ReadonlyMap<TExpression, IUnknownBitmapValue>,
    errors: IStaticInitializerError[],
  ): void {
    const unknown = unknownValues.get(value);
    if (unknown === undefined) return;
    const operator = WholeBitmapOperation.of(value)?.operator;
    // Named once each: `M | M`, or a conditional with `M` in both arms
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
    errors.push({
      code: "E0909",
      span: value.span,
      declaredAt: BindingSite.ofOperands([value], this.context),
      message: `Static initializer must be known at compile time: ${cause}, so not the bits it puts in the enum-typed fields of '${unknown.bitmap}', which only a clamp at run time could keep to their enums (ADR-034)`,
      helpText:
        "Build it from literals, cnx consts and integer macros cnx can read; a macro cnx cannot read, a '/', '%' or '>>' on one, a shift of the bitmap by its width or more, and a const from another file are not known at compile time",
    });
  }

  /** E0909 and E0910 for each value the evaluator checks */
  private checkValues(
    values: readonly ICheckedStaticValue[],
    errors: IStaticInitializerError[],
  ): void {
    for (const checked of values) {
      const { value, settled } = checked;
      const unchecked = this.unchecked(value, checked);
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
      } else if (unchecked !== null) {
        errors.push(unchecked);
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
