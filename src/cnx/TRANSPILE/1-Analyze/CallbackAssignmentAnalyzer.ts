/**
 * ADR-029 callback typing: E0879, E0880.
 *
 * #1322. Two throws in `TypeValidator`, reached from `AssignmentValidator`
 * for exactly one target shape -- `h.down <- f`, a variable's direct field --
 * and reported as `1:0`. A function is a type under ADR-029, so a function
 * NAMED as a value must fit the slot it is placed in: its signature must
 * match the slot's type (E0879), and a function that is itself used as a
 * field type is nominally distinct from every other (E0880). A variable of
 * callback type placed in a slot is not named here: it already carries its
 * type, and codegen never asked; stated below.
 *
 * ## Four slots, one rule
 *
 * The rule is about where a function name lands, and codegen checked one of
 * the four places it can:
 *
 * - an assignment, `h.down <- f` -- checked, for a direct field only;
 *   `this.h.down`, `a.b.down` and a callback-typed variable never reached it
 * - a declaration's initializer, `onDown cb <- f`
 * - a struct initializer's field, `{ down: f }`
 * - a call's argument, `register(f)` -- the case ADR-029's own example marks
 *   `COMPILE ERROR`
 *
 * All four are decided here, from the slot's declared type through the same
 * lookup (`FunctionReference`), at the value's own position.
 *
 * ## What "used as a field type" reads
 *
 * Codegen's nominal rule read a map filled while emitting struct
 * declarations, so it held the structs emitted so far in the CURRENT file:
 * a struct declared below the assignment, in an enclosing scope, or in an
 * include did not count. The per-file symbol view holds every struct this
 * file can see, and that is what a type identity is.
 *
 * ## Stated, not closed
 *
 * A function used only as a PARAMETER type (`void reg(onUp cb)`) is not a
 * nominal type here, as it was not in codegen; widening that is a language
 * decision (ADR-029 §Nominal Typing names struct fields). A cnx function's
 * signature is then held to the C-header rule too, so an inner array
 * dimension (`u8[4][8]` in a `u8[4][4]` slot) is E0879 for both (#1619).
 */

import type ICTypedefSymbol from "../../types/symbols/c/ICTypedefSymbol";
import RegisterInstance from "../../utils/RegisterInstance";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import ProgramAccesses from "../../utils/ProgramAccesses";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../types/syntax/TPostfixOpSyntax";
import OperandTyper from "../../utils/OperandTyper";
import type IVariableDeclarationSyntax from "../../types/syntax/IVariableDeclarationSyntax";
import BindingSite from "../../utils/BindingSite";
import IFunctionSymbol from "../../types/symbols/IFunctionSymbol";
import TypeResolver from "../../utils/TypeResolver";
import CCallbackSignature from "./helpers/CCallbackSignature";
import CallbackSignature from "./helpers/CallbackSignature";
import FunctionReference from "./helpers/FunctionReference";
import IsrCallbackType from "./helpers/IsrCallbackType";
import RegisterArguments from "./helpers/RegisterArguments";
import type IRegisterArgument from "./types/IRegisterArgument";
import ValuePositions from "./helpers/ValuePositions";
import ICallbackAssignmentError from "./types/ICallbackAssignmentError";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IValuePosition from "../../types/IValuePosition";
import SourceOrder from "../../utils/SourceOrder";
import TypedefParamParser from "../../utils/TypedefParamParser";
import CStringArgument from "../../utils/CStringArgument";
import CLandingType from "./helpers/CLandingType";
import type IValuePositions from "../../types/IValuePositions";
import type ILexicalFrame from "../../types/ILexicalFrame";
import type IValueSite from "../../types/IValueSite";
import ISR_TYPE_NAME from "../../utils/constants/ISR_TYPE_NAME";

/** The slot a value fills, for E0880's wording */
interface ISlot {
  readonly verb: "assign" | "pass";
  readonly description: string;
}

class CallbackAssignmentCheck {
  private readonly found: ICallbackAssignmentError[] = [];
  private fieldTypes: ReadonlySet<string> | null = null;

  public constructor(
    private readonly context: IAnalysisContext,
    private readonly positions: ReadonlyMap<TExpression, IValuePosition>,
    private readonly sites: ReadonlyMap<TExpression, IValueSite>,
  ) {}

  public errors(): ICallbackAssignmentError[] {
    return this.found;
  }

  /** An assignment statement, or a `for` loop's init or update */
  public checkSite(site: IAssignmentSyntax): void {
    this.check(
      ValuePositions.assignedTo(this.sites, site)?.typeName ?? null,
      site.value,
      {
        verb: "assign",
        description: CallbackAssignmentCheck.describeTarget(site.target),
      },
    );
  }

  public checkDeclaration(declaration: IVariableDeclarationSyntax): void {
    if (!declaration.initializer) return;
    this.check(declaration.type.text, declaration.initializer, {
      verb: "assign",
      description: `callback variable '${declaration.name}'`,
    });
  }

  /** A struct initializer's fields, and the arguments of each call in a chain */
  public checkExpression(expr: TExpression): void {
    if (expr.kind === "structInitializer") {
      for (const field of expr.fields) {
        this.check(
          ValuePositions.at(this.positions, field.value).typeText,
          field.value,
          { verb: "assign", description: `callback field '${field.name}'` },
        );
      }
      return;
    }
    if (expr.kind !== "postfix") return;
    const registerArguments = new Map(
      RegisterArguments.of(expr, this.context).map((register) => [
        register.arg,
        register,
      ]),
    );
    const scopePath = OperandTyper.scopePathAt(expr.span, this.context);
    for (const chainCall of FunctionReference.callsIn(
      expr,
      scopePath,
      this.context,
    )) {
      const callee = chainCall.callee;
      if (callee === null) continue;
      chainCall.call.arguments.forEach((arg, index) => {
        const param = callee.parameters[index];
        if (param === undefined) return;
        const register = registerArguments.get(arg);
        if (register !== undefined) {
          this.checkRegisterArgument(register);
          return;
        }
        this.check(TypeResolver.getTypeName(param.type), arg, {
          verb: "pass",
          description: `parameter '${param.name}' of function '${chainCall.calledAs}'`,
        });
      });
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

  /** `this.` and `global.` name where the target is, not a field of it */
  private static describeTarget(target: TExpression): string {
    let ops: readonly TPostfixOpSyntax[] = [];
    if (target.kind === "postfix") {
      ops = target.primary.kind === "root" ? target.ops.slice(1) : target.ops;
    }
    const last = ops.at(-1);
    if (last === undefined) {
      return `callback variable '${target.written}'`;
    }
    if (last.kind === "member") {
      return `callback field '${last.name}'`;
    }
    return `callback '${target.written}'`;
  }

  private check(
    slotTypeText: string | null,
    value: TExpression,
    slot: ISlot,
  ): void {
    if (slotTypeText === null) return;
    const scopePath = OperandTyper.scopePathAt(value.span, this.context);
    // ADR-040: the built-in `ISR` is a callback type no program declares
    const isIsr = slotTypeText === ISR_TYPE_NAME;
    const expected = isIsr
      ? IsrCallbackType.at(this.context.sourceFile, value.span)
      : FunctionReference.ofTypeText(slotTypeText, scopePath, this.context);
    if (expected === null) return;
    const actual = FunctionReference.ofValue(value, scopePath, this.context);
    if (actual === null) {
      this.checkForeign(slotTypeText, value, expected);
      return;
    }

    const valueText = value.written;
    if (
      !CallbackSignature.matches(expected, actual) ||
      CCallbackSignature.compareCnx(expected, actual, this.context) ===
        "mismatch"
    ) {
      this.reportSignatureMismatch(value, slotTypeText, expected);
      return;
    }
    // ADR-040: any `void()` function is an ISR, by its signature alone; the
    // nominal rule below is ADR-029's, for a callback type a function names
    if (isIsr) return;

    const actualName = FunctionReference.cNameOf(actual);
    if (
      actualName !== FunctionReference.cNameOf(expected) &&
      this.isFieldType(actualName)
    ) {
      const verb =
        slot.verb === "assign"
          ? `Cannot assign '${valueText}' to`
          : `Cannot pass '${valueText}' as`;
      this.found.push({
        code: "E0880",
        span: value.span,
        message: `${verb} ${slot.description} (expected ${slotTypeText} type, got ${valueText} type - nominal typing)`,
        helpText:
          "A function used as a struct field's type is its own callback type; only a function that is not itself a type may stand in for another (ADR-029).",
        ...CallbackAssignmentCheck.about(expected),
      });
    }
  }

  /**
   * #1619: a function a C header declares is held to the callback type's
   * signature too, by C type identity under the run's header compiler. A
   * shape the header's lowering does not carry stays silent rather than
   * guessed.
   */
  private checkForeign(
    slotTypeText: string,
    value: TExpression,
    expected: IFunctionSymbol,
  ): void {
    const actual = CCallbackSignature.foreignFunction(value, this.context);
    if (actual === null) return;
    if (
      CCallbackSignature.compare(expected, actual, this.context) !== "mismatch"
    ) {
      return;
    }
    this.reportSignatureMismatch(value, slotTypeText, expected);
  }

  /**
   * What an error about a slot of `callbackType` is about: the type's
   * declaration, or the value itself for the built-in `ISR`, which has none
   */
  private static about(
    callbackType: IFunctionSymbol,
  ): Pick<ICallbackAssignmentError, "declaredAt" | "aboutItsPosition"> {
    return callbackType.name === ISR_TYPE_NAME
      ? { aboutItsPosition: true }
      : { declaredAt: BindingSite.ofSymbol(callbackType) };
  }

  private reportSignatureMismatch(
    value: TExpression,
    slotTypeText: string,
    callbackType: IFunctionSymbol,
  ): void {
    this.found.push({
      code: "E0879",
      span: value.span,
      message: `Function '${value.written}' signature does not match callback type '${slotTypeText}'`,
      helpText:
        "A callback must match its type's signature exactly: return type, parameter count, and each parameter's type, const-ness and array-ness (ADR-029).",
      ...CallbackAssignmentCheck.about(callbackType),
    });
  }

  private isFieldType(cName: string): boolean {
    this.fieldTypes ??= this.collectFieldTypes();
    return this.fieldTypes.has(cName);
  }

  private collectFieldTypes(): ReadonlySet<string> {
    return new Set([
      ...this.fieldTypesInFileView(),
      ...this.fieldTypesInProgram(),
    ]);
  }

  /** Field types of the structs this file declares. */
  private fieldTypesInFileView(): string[] {
    const types: string[] = [];
    for (const fields of this.context.symbols.structFields.values()) {
      types.push(...fields.values());
    }
    return types;
  }

  /** Field types of every struct the program declares, in any file. */
  private fieldTypesInProgram(): string[] {
    const program = this.context.program;
    const types: string[] = [];
    for (const sourceFile of program.sourceFiles()) {
      for (const symbol of program.symbolsInFile(sourceFile)) {
        if (symbol.kind !== "struct") continue;
        for (const field of symbol.fields.values()) {
          types.push(TypeResolver.getTypeName(field.type));
        }
      }
    }
    return types;
  }

  /**
   * ADR-071: a callback's `mut` is part of its type. A function wired to a C
   * function-pointer typedef generates the typedef's signature only where each
   * pointer parameter is `mut` exactly when the typedef's is not const;
   * otherwise its prototype is `const SensorReading*` beside a
   * `void (*)(SensorReading *)` it is assigned to, and the C does not compile.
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

  private checkAgainstCTypedef(frame: ILexicalFrame, typedef: ICTypedefSymbol) {
    const parameters = frame.declarations.filter(
      (declaration) => declaration.kind === "parameter",
    );
    parameters.forEach((parameter, index) => {
      if (TypedefParamParser.isParamPointer(typedef.type, index) !== true) {
        return;
      }
      const typedefConst =
        TypedefParamParser.isParamConst(typedef.type, index) === true;
      if (parameter.isConst === typedefConst) return;
      this.found.push({
        code: "E0879",
        span: parameter.span,
        message: `Function '${frame.functionCName}' signature does not match callback type '${typedef.name}': parameter '${parameter.name}' is ${parameter.isConst ? "read-only" : "`mut`"}, and the type's pointer is ${typedefConst ? "const" : "not const"}`,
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
   * E0879 (#2348 review): a function returning a `cstring`, which is
   * `const char*` (ADR-046), landing where C calls it through a pointer to a
   * function returning a `char*` that is not const -- a typedef of one or one
   * written inline, read through this file's headers, which pair the two.
   */
  public checkCStringReturns(positions: IValuePositions): void {
    for (const [value, site] of positions.sites) {
      // A variable that shadows the function is a value of its own type
      const root = OperandTyper.chainOf(value, this.context).root?.kind;
      if (
        !CLandingType.isLanding(site.site) ||
        root === "local" ||
        root === "variable"
      ) {
        continue;
      }
      const returned = FunctionReference.ofValue(
        value,
        OperandTyper.scopePathAt(value.span, this.context),
        this.context,
      )?.returnType;
      if (
        returned === undefined ||
        TypeResolver.getTypeName(returned) !== "cstring"
      ) {
        continue;
      }
      const cReturn = CLandingType.returnOf(value, positions, this.context);
      if (
        cReturn === null ||
        !CStringArgument.isWritableCharPointer(cReturn, this.context)
      ) {
        continue;
      }
      this.found.push({
        code: "E0879",
        span: value.span,
        message: `Function '${value.written}' returns a cstring, which is const char*, and the place it is given to calls it as returning '${cReturn}'`,
        helpText:
          "A cstring is const char*, `mut` or not (ADR-046): declare the C function pointer's return const char*.",
      });
    }
  }
}

class CallbackAssignmentAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  /** #1991: reads 1.2's syntax, not the parse tree */
  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
  ): ICallbackAssignmentError[] {
    const check = new CallbackAssignmentCheck(
      this.context,
      positions.positions,
      positions.sites,
    );
    ProgramAccesses.checkEverything(program, check);
    check.checkCTypedefCallbacks();
    check.checkCStringReturns(positions);
    return check.errors().sort(SourceOrder.bySpan);
  }
}

export default CallbackAssignmentAnalyzer;
