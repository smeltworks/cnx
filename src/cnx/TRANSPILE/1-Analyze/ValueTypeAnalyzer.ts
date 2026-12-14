/**
 * E0962: a place typed by a type no value has. A variable -- a file's, a
 * scope's, a statement's or a `for` header's -- a struct field, and the
 * element of an array of either hold a value, so their type must be one a
 * value can have. `void` is not, and neither is a function type: a C
 * header's `typedef uint8_t Fn(int);` names the function, not a pointer to
 * one. Each was emitted as written and exited 0: `void v;` became
 * `void v = 0;` and `Fn f <- 3;` became `Fn f = 3;`, which gcc rejects.
 *
 * A parameter is not such a place. C reads a function type written there as
 * a pointer to the function, and cnx has no `void` parameter (E0926). A
 * function's result may be `void`.
 *
 * Whether a header's type is one of these is the header's reading
 * (`IHeaderTypeReading.noValue`), taken through its typedefs once by 1.4.
 */

import BindingSite from "../../utils/BindingSite";
import OperandTyper from "../../utils/OperandTyper";
import SourceOrder from "../../utils/SourceOrder";
import VariableDeclarations from "../../utils/VariableDeclarations";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TTypeSyntax from "../../types/syntax/TTypeSyntax";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IValueTypeError from "./types/IValueTypeError";

class ValueTypeAnalyzer {
  private readonly found: IValueTypeError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(program: IProgramSyntax): IValueTypeError[] {
    for (const { declaration } of VariableDeclarations.in(program)) {
      this.check(declaration.name, declaration.type);
    }
    for (const { declaration } of program.members) {
      if (declaration.kind !== "struct") continue;
      for (const field of declaration.fields) {
        this.check(field.name, field.type);
      }
    }
    return this.found.sort(SourceOrder.bySpan);
  }

  /** One place's type, by the element type of an array */
  private check(name: string, written: TTypeSyntax): void {
    const type = ValueTypeAnalyzer.elementOf(written);
    if (type.kind === "void") {
      this.found.push({
        code: "E0962",
        span: type.span,
        aboutItsPosition: true,
        message: `'${name}' cannot be 'void': no value has that type`,
        helpText: ValueTypeAnalyzer.HELP,
      });
      return;
    }
    if (type.kind !== "user") return;
    const reading = OperandTyper.headerReader(this.context)(type.name, false);
    if (!reading?.noValue) return;
    this.found.push({
      code: "E0962",
      span: type.span,
      declaredAt: BindingSite.ofCName(type.name, this.context),
      message:
        reading.noValue === "void"
          ? `'${name}' cannot be '${type.name}', which is 'void': no value has that type`
          : `'${name}' cannot be '${type.name}', which is a function type: no value has one`,
      helpText: ValueTypeAnalyzer.HELP,
    });
  }

  private static elementOf(type: TTypeSyntax): TTypeSyntax {
    return type.kind === "array"
      ? ValueTypeAnalyzer.elementOf(type.element)
      : type;
  }

  private static readonly HELP =
    "Give it a type a value has. To hold a function, use a pointer to one: a C function pointer typedef, or a cnx function's name as a callback type (ADR-029).";
}

export default ValueTypeAnalyzer;
