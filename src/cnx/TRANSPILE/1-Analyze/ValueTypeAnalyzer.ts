/**
 * E0962: a place typed by a type no value has. A variable -- a file's, a
 * scope's, a statement's or a `for` header's -- a parameter, a struct field,
 * and the element of an array of any of them hold a value, so their type
 * must be one a value can have. `void` is not, and neither is a function
 * type: a C header's `typedef uint8_t Fn(int);` names the function, not a
 * pointer to one. Each was emitted as written and exited 0: `void v;` became
 * `void v = 0;`, `Fn f <- 3;` became `Fn f = 3;` and `Fn[2] fs` a parameter
 * `const Fn fs[2]`, which gcc rejects, and `void v` a parameter
 * `const void* v`.
 *
 * One exception: a parameter of a function type that is not an array, which
 * C reads as a pointer to the function. A function's result may be `void`,
 * through a typedef too, but not a function type: C has no function that
 * returns one.
 *
 * Whether a header's type is one of these is the header's reading
 * (`IHeaderTypeReading.noValue`), taken through its typedefs once by 1.4.
 */

import BindingSite from "../../utils/BindingSite";
import OperandTyper from "../../utils/OperandTyper";
import SourceOrder from "../../utils/SourceOrder";
import VariableDeclarations from "../../utils/VariableDeclarations";
import type IFunctionDeclarationSyntax from "../../types/syntax/IFunctionDeclarationSyntax";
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
      if (declaration.kind === "struct") {
        for (const field of declaration.fields) {
          this.check(field.name, field.type);
        }
      }
      if (declaration.kind === "function") {
        this.checkFunction(declaration);
      }
    }
    return this.found.sort(SourceOrder.bySpan);
  }

  /** A function's parameters, and its result, which may be `void` */
  private checkFunction(declaration: IFunctionDeclarationSyntax): void {
    for (const parameter of declaration.parameters ?? []) {
      // C reads a scalar parameter of a function type as a pointer to it. A
      // dimension written after the name is E0874, so an array's is its type.
      this.check(
        parameter.name,
        parameter.type,
        parameter.type.kind !== "array",
      );
    }
    const result = declaration.returnType;
    if (result.kind !== "user") return;
    if (this.noValueOf(result.name) !== "function") return;
    this.found.push({
      code: "E0962",
      span: result.span,
      declaredAt: BindingSite.ofCName(result.name, this.context),
      message: `'${declaration.name}' cannot return '${result.name}', which is a function type: no function returns one`,
      helpText: ValueTypeAnalyzer.HELP,
    });
  }

  /**
   * One place's type, by the element type of an array. `readsAsPointer`: a
   * function type written here is a pointer to the function, as a scalar
   * parameter's is.
   */
  private check(
    name: string,
    written: TTypeSyntax,
    readsAsPointer = false,
  ): void {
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
    const noValue = this.noValueOf(type.name);
    if (noValue === null || (noValue === "function" && readsAsPointer)) {
      return;
    }
    this.found.push({
      code: "E0962",
      span: type.span,
      declaredAt: BindingSite.ofCName(type.name, this.context),
      message:
        noValue === "void"
          ? `'${name}' cannot be '${type.name}', which is 'void': no value has that type`
          : `'${name}' cannot be '${type.name}', which is a function type: no value has one`,
      helpText: ValueTypeAnalyzer.HELP,
    });
  }

  /** What a header's type names that is no value, read by 1.4 */
  private noValueOf(typeName: string): "void" | "function" | null {
    return (
      OperandTyper.headerReader(this.context)(typeName, false)?.noValue ?? null
    );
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
