/**
 * The callback rules the one type-assignment check does not decide.
 *
 * Whether a function fits the place it lands in -- its signature against the
 * place's function type (E0879), and ADR-029's nominal rule (E0880) -- is
 * `ValidTypeAssignment`'s, for every place a value lands (#1498). What stays
 * here is about something other than one value and its place:
 *
 * - E0940 (ADR-072): a register parameter takes an instance of its register
 *   type, which is no value type.
 * - E0879 (ADR-071): a function wired to a C function-pointer typedef, at
 *   each of its parameters whose `mut` the typedef contradicts: its pointer's
 *   `const`, since 2.2 writes the function in that typedef's shape (#895), or
 *   a copy, which a write does not reach the caller through (#2146). A
 *   `cstring` keeps its own C type there (ADR-046), which the check above
 *   compares.
 */

import type ICallbackParameterTaking from "../../types/ICallbackParameterTaking";
import type ICallbackWiring from "../../types/ICallbackWiring";
import CTypeIdentity from "../../utils/CTypeIdentity";
import RegisterInstance from "../../utils/RegisterInstance";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import ProgramAccesses from "../../utils/ProgramAccesses";
import type TExpression from "../../types/syntax/TExpression";
import OperandTyper from "../../utils/OperandTyper";
import BindingSite from "../../utils/BindingSite";
import RegisterArguments from "./helpers/RegisterArguments";
import type IRegisterArgument from "./types/IRegisterArgument";
import ICallbackAssignmentError from "./types/ICallbackAssignmentError";
import type IAnalysisContext from "./types/IAnalysisContext";
import SourceOrder from "../../utils/SourceOrder";
import type ILexicalFrame from "../../types/ILexicalFrame";

class CallbackAssignmentCheck {
  private readonly found: ICallbackAssignmentError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public errors(): ICallbackAssignmentError[] {
    return this.found;
  }

  /** E0940: the register arguments of each call in a chain */
  public checkRegisterArguments(expr: TExpression): void {
    if (expr.kind !== "postfix") return;
    for (const register of RegisterArguments.of(expr, this.context)) {
      this.checkRegisterArgument(register);
    }
  }

  /**
   * E0940 (ADR-072): a register parameter's slot takes an instance of its
   * register type, or a register parameter of that type passed on
   */
  private checkRegisterArgument(register: IRegisterArgument): void {
    const arg = register.arg;
    const paramName = register.paramName;
    const callee = register.callee;
    const calledAs = register.calledAs;
    const layout = register.layout;
    const passed = OperandTyper.wholeRegisterTypeOf(arg, this.context);
    if (passed === layout.fullyQualifiedCName) return;
    const what =
      passed === null
        ? "is not a register instance"
        : `is a register of type '${RegisterInstance.cnxNameOf(this.context.program, passed)}'`;
    const wanted = layout.cnxScopedName;
    this.found.push({
      code: "E0940",
      span: arg.span,
      message: `'${arg.written}' ${what}; parameter '${paramName}' of function '${calledAs}' takes a '${wanted}'`,
      helpText: `Pass an instance of '${wanted}' declared at file or scope level (\`${layout.name} NAME(address);\`), or a '${wanted}' parameter (ADR-072).`,
      declaredAt: BindingSite.ofSymbol(callee),
    });
  }

  /**
   * ADR-071: a callback's `mut` is part of its type. A function wired to a C
   * function-pointer typedef generates the typedef's signature only where each
   * pointer parameter is `mut` exactly when the typedef's is not const;
   * otherwise its prototype is `const SensorReading*` beside a
   * `void (*)(SensorReading *)` it is assigned to, and the C does not compile.
   * A parameter the typedef takes as a copy is never `mut` (#2146).
   */
  public checkCTypedefCallbacks(): void {
    const program = this.context.program;
    const typedefs = program.callbackCompatibleFunctions();
    const visit = (frame: ILexicalFrame): void => {
      const typedef =
        frame.functionCName === null
          ? undefined
          : typedefs.get(frame.functionCName);
      if (typedef !== undefined) {
        this.checkAgainstCTypedef(frame, typedef);
      }
      for (const child of frame.children) visit(child);
    };
    visit(
      program.lexicalFrameAt(this.context.sourceFile, { line: 0, column: 0 }),
    );
  }

  private checkAgainstCTypedef(frame: ILexicalFrame, typedef: ICallbackWiring) {
    const parameters = frame.declarations.filter(
      (declaration) => declaration.kind === "parameter",
    );
    parameters.forEach((parameter, index) => {
      const takes = this.takenAs(typedef.takes[index]);
      if (takes === null || parameter.isConst === takes.isReadOnly) return;
      this.found.push({
        code: "E0879",
        span: parameter.span,
        message: `Function '${frame.functionCName}' signature does not match callback type '${typedef.name}': parameter '${parameter.name}' is ${parameter.isConst ? "read-only" : "`mut`"}, and the type${takes.words}`,
        helpText:
          "A callback's parameter is `mut` exactly where its C type's pointer is not const (ADR-071).",
        ...(parameter.isConst && {
          declaredAt: {
            sourcePath: this.context.sourceFile,
            line: parameter.extent.line,
            column: parameter.extent.column,
          },
        }),
      });
    });
  }

  /**
   * Whether a parameter's `mut` is what the C typedef forbids, `isReadOnly`, or
   * what it asks for, and what an E0879 says of it. Null where the typedef does
   * not decide it, and for a type the run cannot read, which may be a pointer.
   */
  private takenAs(
    taking: ICallbackParameterTaking | null,
  ): { readonly isReadOnly: boolean; readonly words: string } | null {
    if (taking === null) return null;
    if (taking.by === "pointer") {
      return { isReadOnly: false, words: "'s pointer is not const" };
    }
    if (taking.by === "pointer to const") {
      return { isReadOnly: true, words: "'s pointer is const" };
    }
    const isCopy =
      taking.by === "function" ||
      (taking.type !== null && CTypeIdentity.isRead(taking.type, this.context));
    return isCopy ? { isReadOnly: true, words: " takes a copy" } : null;
  }
}

class CallbackAssignmentAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(program: IProgramSyntax): ICallbackAssignmentError[] {
    const check = new CallbackAssignmentCheck(this.context);
    for (const expr of ProgramAccesses.expressions(program)) {
      check.checkRegisterArguments(expr);
    }
    check.checkCTypedefCallbacks();
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default CallbackAssignmentAnalyzer;
