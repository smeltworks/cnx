const NO_ADDRESS_HELP =
  "C takes its address, and it has none: a list, a struct literal, a bit, a bitmap's field, a C bit-field and a call's or an operator's result, a ternary's among them, are values. Copy it into a variable and pass that.";

/**
 * A C function's pointer parameter takes an object of the type it points to:
 * E0895.
 *
 * #1977, owner ruling: a struct handed to a C function's `const uint8_t*` is a
 * compile error. The C was `send_u8(&r, 12U)` -- exit 0, and an
 * incompatible-pointer conversion gcc 14 rejects -- with a byte count nobody
 * checks against the object. A `u32` handed to the same parameter was passed
 * as `w`, a pointer made from an integer. One rule covers both: the argument's
 * C type is the pointee's, or the parameter is `void*`. A read-only argument
 * also needs a parameter that points to const, or C could write to it: that
 * is a write, so it is ADR-071's E0900.
 *
 * E0896, owner ruling: cnx cannot see how a C function uses its pointer --
 * one `u8` or `n` of them -- so it accepts both, and warns that the call is not
 * memory safe.
 *
 * E0930, #2117 (owner ruling 2026-11-12): a scanf-family call says which
 * arguments it writes only in a literal format (`ScanfFormat`), so a format
 * that is not a string literal is a compile error.
 *
 * Asked only where both sides are known: a C function (a cnx function's
 * parameters are cnx's own), a parameter of exactly one pointer, and an
 * argument the typer types as a declared value. A literal or an expression is
 * passed as a compound literal of the parameter's type.
 */

import OperandTyper from "../../utils/OperandTyper";
import ExpressionShape from "../../utils/ExpressionShape";
import CCallee from "./helpers/CCallee";
import FunctionReference from "./helpers/FunctionReference";
import CArgumentWrite from "./helpers/CArgumentWrite";
import WrittenBinding from "../../utils/WrittenBinding";
import BoundDeclaration from "./helpers/BoundDeclaration";
import BindingSite from "../../utils/BindingSite";
import invariant from "../../utils/invariant";
import MutArgument from "./helpers/MutArgument";
import ArgumentQualifier from "./helpers/ArgumentQualifier";
import AnonymousStructName from "../../utils/AnonymousStructName";
import CPointerParameter from "../../utils/CPointerParameter";
import CHandleArgument from "./helpers/CHandleArgument";
import DeclaredTypeFacts from "../../utils/DeclaredTypeFacts";
import StringValueForm from "../../utils/StringValueForm";
import CStringArgument from "../../utils/CStringArgument";
import CallReach from "../../utils/CallReach";
import CallParameter from "../../utils/CallParameter";
import BuiltStringArgument from "./helpers/BuiltStringArgument";
import ConstantExpression from "./helpers/ConstantExpression";
import CLandingType from "./helpers/CLandingType";
import NumberPointerConversion from "./helpers/NumberPointerConversion";
import type TValueSite from "../../types/TValueSite";
import SourceOrder from "../../utils/SourceOrder";
import type IValuePositions from "../../types/IValuePositions";
import type IHeldCPointer from "../../types/IHeldCPointer";
import HeldCPointer from "./helpers/HeldCPointer";
import ScanfFormat from "../../utils/ScanfFormat";
import ExpressionNodes from "../../utils/ExpressionNodes";
import type IOperandType from "../../types/IOperandType";
import type TStringPart from "../../types/TStringPart";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type TExpression from "../../types/syntax/TExpression";
import type IBaseAnalysisError from "./types/IBaseAnalysisError";
import TypeAssignmentErrors from "./helpers/TypeAssignmentErrors";
import TypeAssignmentInputs from "./helpers/TypeAssignmentInputs";
import ValuePositions from "./helpers/ValuePositions";
import ValidTypeAssignment from "../../utils/ValidTypeAssignment";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IPassedParameter from "../../types/IPassedParameter";
import type ICCallee from "./types/ICCallee";
import type ICCalleeSignature from "./types/ICCalleeSignature";

class CPointerArgumentCheck {
  private readonly found: IBaseAnalysisError[] = [];
  /** The C strings `checkCStringLandings` reported, which no other rule judges again */
  private readonly landed = new Set<TExpression>();

  public constructor(
    private readonly context: IAnalysisContext,
    /** Each argument's C pointer, as 2.1 decided it once (`HeldCPointer`) */
    private readonly held: ReadonlyMap<TExpression, IHeldCPointer | null>,
    private readonly positions: IValuePositions,
  ) {}

  public errors(): IBaseAnalysisError[] {
    return this.found;
  }

  /** A call to a C (or C++) function, and nothing after it (`CCallee`) */
  public checkExpression(expr: TExpression): void {
    if (expr.kind !== "postfix") return;
    // Each call in a chain reaches its own callee (`get_pair(p).a`, #2473)
    for (const chainCall of FunctionReference.callsIn(expr, this.context)) {
      if (chainCall.cCallee !== null) this.checkCall(chainCall.cCallee);
    }
  }

  private checkCall(callee: ICCallee): void {
    this.rejectsFormatNotLiteral(callee);
    const lost = this.rejectsLostWrites(callee);
    // The one overload this call can reach, by the rule E0708 and E0899 read
    const reached = CCallee.reachable(callee);
    const only = reached.length === 1 ? reached[0] : undefined;
    callee.arguments.forEach((arg, index) => {
      if (lost.has(index) || this.landed.has(arg)) return;
      if (BuiltStringArgument.forC(arg, reached, index, this.context)) {
        this.checkBuilt(arg, callee, reached, index);
        return;
      }
      const passed = this.passedParameters(callee, reached, index, arg);
      const declared = only && passed[0]?.declared;
      const parameter = only && passed[0]?.passedFor;
      if (
        declared !== undefined &&
        parameter !== undefined &&
        parameter !== declared &&
        this.rejectsPointerForArray(arg, declared, parameter, index, callee)
      ) {
        return;
      }
      // An object is passed by its address (#1978), E0895 where its type is
      // not the pointee's. A ternary is not one, though its arms may be: C
      // gives it no address. An array parameter takes a whole array, which
      // reaches it as a temporary of its shape (ADR-035, #2205)
      if (
        parameter !== undefined &&
        !MutArgument.isWritable(arg, this.context) &&
        (CallParameter.takesWholeArray(parameter, this.context)
          ? this.rejectsLostArrayWrite(arg, callee, index)
          : this.rejectsNoAddress(arg, parameter, index, callee.name) ||
            this.rejectsNumber(arg, parameter, index, callee.name))
      ) {
        return;
      }
      // A value C holds as a pointer is the parameter, or its address is
      // (#2774, #2777): one answer at any spelling of the parameter, asked of
      // every overload the call can reach (#2783)
      const judged = this.judgedPointerParameters(passed);
      const held = judged === null ? null : HeldCPointer.of(this.held, arg);
      if (
        judged !== null &&
        held !== null &&
        this.rejectsPointer(arg, judged, held, index, callee.name)
      ) {
        return;
      }
      // A pointer to a function type takes a function, not an object
      const takesFunction =
        parameter !== undefined &&
        CPointerParameter.readingOf(parameter, this.context.symbolTable) !==
          null;
      const pointee =
        parameter === undefined || takesFunction
          ? null
          : CPointerParameter.pointeeOf(parameter, this.context.symbolTable);
      if (
        parameter !== undefined &&
        held === null &&
        pointee !== null &&
        pointee !== "void" &&
        this.rejectsType(arg, callee.name, index, pointee)
      ) {
        return;
      }
      if (
        parameter !== undefined &&
        held === null &&
        pointee === null &&
        !takesFunction &&
        this.rejectsNoPointer(arg, parameter.type, index, callee.name)
      ) {
        return;
      }
      if (
        this.rejectsReadOnlyWrite(callee, index, parameter, pointee) ||
        this.rejectsShortStorage(arg, parameter, index, callee)
      ) {
        return;
      }
      if (pointee === null) return;
      this.warnsNotMemorySafe(arg, callee, index);
    });
  }

  /**
   * E0969 (ADR-024, ADR-046): a number for a pointer parameter -- one C
   * spells with a `*`, through its typedefs too. Only an object is passed
   * by its address; any other number reaches C as the pointer itself, and
   * `0` as its null pointer. The caller passes only an argument that is no
   * object. A pointer to a function takes a function, which the one
   * type-assignment check judges, a number among the rest (E0978, #1498). An
   * array parameter that takes a whole array is never asked: a number for
   * one is E0866, which ADR-035's step reports (#1498 review). One that takes
   * none, a `char` array, is the pointer C adjusts it to.
   */
  private rejectsNumber(
    arg: TExpression,
    parameter: ICCalleeSignature["parameters"][number],
    index: number,
    name: string,
  ): boolean {
    const pointer = CPointerArgumentCheck.pointerText(parameter, this.context);
    if (pointer === null) return false;
    const place = TypeAssignmentInputs.pointerParameter(
      pointer,
      `passed for parameter ${index + 1} of '${name}' (${pointer})`,
      name,
    );
    const found = NumberPointerConversion.landing(arg).flatMap((leaf) => {
      const inputs = TypeAssignmentInputs.of(leaf, place, this.context);
      // The one type-assignment check decides the pair (#1498). A struct or a
      // pointer for this parameter is the address rules' (E0970, E0895)
      const conversion = ValidTypeAssignment.judgeWithoutPlaceType(
        inputs.value,
        inputs.facts,
      );
      return conversion.kind === "noConversion" &&
        conversion.reason === "numberIntoPointer"
        ? [
            TypeAssignmentErrors.ofNoConversion(
              conversion.reason,
              {
                leaf,
                value: inputs.value,
                place: null,
                written: leaf.written,
                facts: inputs.facts,
                placeText: pointer,
                verb: "pass",
                site: null,
              },
              this.context,
            ),
          ]
        : [];
    });
    this.found.push(...found);
    return found.length > 0;
  }

  /**
   * E0970 (#1978): a value for a pointer parameter that takes its address --
   * one of the type the pointer points to, a struct literal, or a struct for
   * a `void*` -- that has no address: a call's or an operator's result, a
   * ternary's among them, a bit, a bitmap's field, a C bit-field, a list.
   * A handle is already the pointer. The caller passes only an argument that
   * is no object, so one error names the whole of it.
   */
  private rejectsNoAddress(
    arg: TExpression,
    parameter: ICCalleeSignature["parameters"][number],
    index: number,
    name: string,
  ): boolean {
    const pointee = CPointerParameter.pointeeOf(
      parameter,
      this.context.symbolTable,
    );
    if (pointee === null) return false;
    const pointer = CPointerParameter.spelledWithConst(parameter);
    const declaredAt = BindingSite.ofCName(name, this.context, "function");
    const taken = NumberPointerConversion.landing(arg).some((leaf) =>
      this.hasNoAddress(leaf, pointee),
    );
    if (!taken) return false;
    this.found.push({
      code: "E0970",
      span: arg.span,
      message: `'${arg.written}' has no address, and parameter ${index + 1} of '${name}' (${pointer}) takes one`,
      helpText: NO_ADDRESS_HELP,
      declaredAt,
    });
    return true;
  }

  /**
   * Whether the pointer parameter takes the address of `leaf`, which is no
   * object: a list or a struct literal, or a value of the pointee's type
   */
  private hasNoAddress(leaf: TExpression, pointee: string): boolean {
    if (leaf.kind === "structInitializer" || leaf.kind === "arrayInitializer") {
      return true;
    }
    const typed = OperandTyper.typeOf(leaf, this.context);
    const typeName = typed?.typeName ?? null;
    // A literal is E0969's, `0` C's null pointer; an array or a string
    // decays to a pointer, and a handle is one
    if (
      typed === null ||
      typeName === null ||
      typed.form.kind === "literal" ||
      typed.dimensions.length > 0 ||
      NumberPointerConversion.handleOf(typed) !== null
    ) {
      return false;
    }
    const cType = CPointerParameter.valueType(typed, typeName);
    if (CPointerParameter.pointsToA(cType, pointee, this.context.symbolTable)) {
      return true;
    }
    return pointee === "void" && this.isStruct(typeName);
  }

  private isStruct(typeName: string): boolean {
    return DeclaredTypeFacts.isStruct(
      this.context.symbols,
      this.context.symbolTable,
      typeName,
    );
  }

  /**
   * How a message names a pointer parameter's type as C declares it --
   * `const char*`, `TaskHandle` -- or null for one that is no
   * pointer, or a pointer to a function (E0978's). 1.3 keeps a leading
   * `const` apart.
   */
  private static pointerText(
    parameter: ICCalleeSignature["parameters"][number],
    context: IAnalysisContext,
  ): string | null {
    if (CPointerParameter.readingOf(parameter, context.symbolTable) !== null) {
      return null;
    }
    // An array parameter cnx takes no whole array for is the pointer C
    // adjusts it to: `const char label[8]` is `const char*` (#2776 review)
    const passed = CallParameter.asPassed(parameter);
    return CPointerParameter.isPointer(passed.type, context.symbolTable)
      ? CPointerParameter.spelledWithConst(passed)
      : null;
  }

  /** E0896: cnx cannot see how far C reads or writes through the pointer */
  private warnsNotMemorySafe(
    arg: TExpression,
    callee: ICCallee,
    index: number,
  ): void {
    this.found.push({
      code: "E0896",
      span: arg.span,
      message: `cnx cannot see how '${callee.name}' uses parameter ${index + 1}, so passing '${arg.written}' to it is not memory safe`,
      helpText: `Consider converting '${callee.name}' to cnx.`,
      severity: "warning",
    });
  }

  /** What a built argument needs: a const pointee, known parts, a result not into it */
  private checkBuilt(
    arg: TExpression,
    callee: ICCallee,
    reached: readonly ICCalleeSignature[],
    index: number,
  ): void {
    if (
      this.rejectsBuiltWrite(arg, callee, reached, index) ||
      this.rejectsUnknownLength(arg, callee, index) ||
      this.rejectsPointerResult(arg, callee, reached, index) ||
      this.rejectsShortStorage(
        arg,
        CallReach.shapedFor(
          reached.map((signature) => signature.parameters),
          index,
        ),
        index,
        callee,
      )
    ) {
      return;
    }
    this.warnsNotMemorySafe(arg, callee, index);
  }

  /**
   * E0866: a value passed for a `char` array parameter of a size cnx folds,
   * which C may access whole through the `char*` it is (`const char
   * name[16]`: 16 bytes), is stored in that many bytes, or gcc rejects the
   * call (-Wstringop-overread, -Wstringop-overflow; #1498 review). A
   * string's storage is its capacity and its terminator, a built one's what
   * it is built at. Storage cnx cannot count, a `cstring`'s or an unsized
   * `string`'s, is C's to judge, as on v0.5.0: gcc is silent on it too
   * (owner ruling on the #2776 review).
   */
  private rejectsShortStorage(
    arg: TExpression,
    parameter: ICCalleeSignature["parameters"][number] | undefined,
    index: number,
    callee: ICCallee,
  ): boolean {
    const size =
      parameter === undefined
        ? null
        : CallParameter.charsRead(parameter, this.context);
    if (size === null) return false;
    const bytes = StringValueForm.storageBytes(arg, this.context, (length) =>
      ConstantExpression.valueAt(length, this.context),
    );
    if (bytes === null || bytes >= size) return false;
    this.found.push({
      code: "E0866",
      span: arg.span,
      declaredAt: BindingSite.ofCName(callee.name, this.context, "function"),
      message: `'${arg.written}' is stored in ${bytes} bytes, and parameter ${index + 1} of '${callee.name}' is a char[${size}], all of which C may access`,
      helpText: `Pass a string<${size - 1}> or a longer one, or a char array of ${size} or more: a char array parameter's size is the bytes C may access through it.`,
    });
    return true;
  }

  /**
   * E0915 (#2348 review): a built argument for a parameter C may write
   * through (`CArgumentWrite`). The write lands in the temporary and is
   * lost, as for a cnx `mut` parameter (ADR-071 Decision 2).
   */
  private rejectsBuiltWrite(
    arg: TExpression,
    callee: ICCallee,
    reached: readonly ICCalleeSignature[],
    index: number,
  ): boolean {
    // The parameter the string is built for (`CallReach.shapedFor`): one C
    // may write through loses the write, whatever another overload takes
    const shaped = CallReach.shapedFor(
      reached.map((signature) => signature.parameters),
      index,
    );
    if (
      !CArgumentWrite.mayWrite(callee, index, this.context) &&
      !(
        shaped !== undefined &&
        shaped.isArray !== true &&
        !CPointerParameter.pointsToConst(shaped) &&
        CStringArgument.isWritableCharPointer(
          CPointerParameter.spelledAsRead(shaped),
          this.context,
        )
      )
    ) {
      return false;
    }
    this.found.push({
      code: "E0915",
      span: arg.span,
      message: CPointerArgumentCheck.lostWrite(arg, callee, index),
      helpText: `A C pointer parameter that is not const writes its argument (ADR-071 Decision 2); copy '${arg.written}' into a \`mut\` string<N> and pass that, or declare the C parameter const char*.`,
      severity: "error",
    });
    return true;
  }

  /**
   * E0915 (#2205): a value that is no object, for an array parameter C may
   * write through (`CArgumentWrite`). It reaches C as a temporary of the
   * parameter's shape, so the write is lost, as it would be for a cnx `mut`
   * array parameter (ADR-071 Decision 2). Any other such value is the
   * temporary C reads.
   */
  private rejectsLostArrayWrite(
    arg: TExpression,
    callee: ICCallee,
    index: number,
  ): boolean {
    if (!CArgumentWrite.mayWrite(callee, index, this.context)) return false;
    this.found.push({
      code: "E0915",
      span: arg.span,
      declaredAt: BindingSite.ofCName(callee.name, this.context, "function"),
      message: CPointerArgumentCheck.lostWrite(arg, callee, index),
      helpText: `An array parameter whose elements are not const writes its argument (ADR-071 Decision 2); assign '${arg.written}' to a \`mut\` array and pass that, or declare the C parameter's elements const.`,
      severity: "error",
    });
    return true;
  }

  /** E0915's message: a write C would make into a temporary */
  private static lostWrite(
    arg: TExpression,
    callee: ICCallee,
    index: number,
  ): string {
    return `cannot pass '${arg.written}' to parameter ${index + 1} of '${callee.name}', which '${callee.name}' may write through: it is not a variable, so the write would be lost`;
  }

  /** E0930: a scanf-family format that is not a string literal */
  private rejectsFormatNotLiteral(callee: ICCallee): void {
    const writes = ScanfFormat.writesOf(callee.name, callee.arguments);
    if (writes.kind !== "format-not-literal") return;
    this.found.push({
      code: "E0930",
      span: writes.format.span,
      message: `the format of '${callee.name}' is not a string literal, so cnx cannot tell which arguments '${callee.name}' writes`,
      helpText: `Write the format as a string literal, e.g. ${callee.name}(..., "%d", value).`,
      severity: "error",
      // #1523: the rule is about the format, so the format's declaration
      declaredAt: BindingSite.ofOperands([writes.format], this.context),
    });
  }

  /**
   * E0915: a conversion fills an argument that is no variable (`MutArgument`),
   * so C would take its address and fail, or the write would be lost; or one
   * whose qualifier its address would drop (#2398)
   */
  private rejectsLostWrites(callee: ICCallee): ReadonlySet<number> {
    const lost = new Set<number>();
    const writes = ScanfFormat.writesOf(callee.name, callee.arguments);
    if (writes.kind !== "literal") return lost;
    for (const index of writes.written) {
      const arg = callee.arguments[index];
      if (arg === undefined || MutArgument.isWritable(arg, this.context)) {
        continue;
      }
      this.found.push({
        code: "E0915",
        span: arg.span,
        // #1402: about the argument the format writes
        declaredAt: BindingSite.ofChain(arg, this.context),
        message: `cannot pass '${arg.written}' as argument ${index + 1} of '${callee.name}', which its format writes: it is not a variable, so the write would be lost`,
        helpText: `A scanf-family conversion writes its argument (ADR-071 Decision 2); pass a \`mut\` variable.`,
        severity: "error",
      });
      lost.add(index);
    }
    for (const index of writes.written) {
      const arg = callee.arguments[index];
      const qualifier =
        arg === undefined || lost.has(index)
          ? null
          : ArgumentQualifier.of(arg, this.context);
      if (qualifier === null) continue;
      this.found.push({
        code: "E0915",
        span: arg.span,
        // #1402: about the argument the format writes
        declaredAt: BindingSite.ofChain(arg, this.context),
        message: `cannot pass '${arg.written}' as argument ${index + 1} of '${callee.name}', which its format writes: it is ${qualifier.is}, and '${callee.name}' would write it through a plain pointer, so the ${qualifier.write} write would be lost`,
        helpText: `Scan into a \`mut\` local, then assign it to '${arg.written}' (ADR-071 Decision 2, #2398).`,
        severity: "error",
      });
      lost.add(index);
    }
    return lost;
  }

  /**
   * E0900, the one decision: a read-only binding handed to a C callee that may
   * write it (`CArgumentWrite`) -- through a pointer, `void*` included, an
   * array, a reference, a variadic callee's `...`, or every overload the call
   * can reach. The message says which.
   */
  private rejectsReadOnlyWrite(
    callee: ICCallee,
    index: number,
    parameter: ICCalleeSignature["parameters"][number] | undefined,
    pointee: string | null,
  ): boolean {
    const written =
      WrittenBinding.ofExpression(callee.arguments[index], this.context)
        ?.binding ?? null;
    if (
      !CArgumentWrite.mayWrite(callee, index, this.context) ||
      BoundDeclaration.of(written)?.isConst !== true
    ) {
      return false;
    }
    this.found.push({
      code: "E0900",
      span: callee.arguments[index].span,
      ...this.readOnlyWriteText(callee, index, parameter, pointee),
      severity: "error",
      declaredAt: BindingSite.of(written, this.context),
    });
    return true;
  }

  /** What E0900 says about the write `rejectsReadOnlyWrite` found */
  private readOnlyWriteText(
    callee: ICCallee,
    index: number,
    parameter: ICCalleeSignature["parameters"][number] | undefined,
    pointee: string | null,
  ): { readonly message: string; readonly helpText: string } {
    const arg = callee.arguments[index];
    const name = callee.name;
    if (callee.signatures.length > 1) {
      return {
        message: `'${arg.written}' is read-only, and every overload of '${name}' this call can reach may write through argument ${index + 1}`,
        helpText: `Declare '${arg.written}' \`mut\`, or give '${name}' an overload that takes it const.`,
      };
    }
    if (parameter === undefined) {
      return {
        message: `'${arg.written}' is read-only, and argument ${index + 1} of '${name}' fills its '...', which '${name}' may write through`,
        helpText: `Declare '${arg.written}' \`mut\`.`,
      };
    }
    const constSpelled = CPointerParameter.constSpelled(
      parameter,
      this.context.symbolTable,
    );
    if (constSpelled !== null) {
      const helpText = `Declare '${arg.written}' \`mut\`, or declare the C parameter ${constSpelled}.`;
      if (pointee === null) {
        return {
          message: `'${arg.written}' is read-only, and parameter ${index + 1} of '${name}' is a pointer to a pointer '${name}' may write through`,
          helpText,
        };
      }
      const objectType = this.objectTypeOf(arg);
      const typeSuffix = objectType === null ? "" : ` ${objectType}`;
      return {
        message: `'${arg.written}' is read-only${typeSuffix}, and parameter ${index + 1} of '${name}' is a pointer '${name}' may write through`,
        helpText,
      };
    }
    // `const registers_t` would make the pointer const, not what it points to,
    // and a struct with no name has no other const spelling (#1609)
    const unnamed =
      AnonymousStructName.of(CPointerParameter.asRead(parameter).type) !== null;
    return {
      message: `'${arg.written}' is read-only, and parameter ${index + 1} of '${name}' is ${CPointerArgumentCheck.kindOf(parameter)} '${name}' may write through`,
      helpText: unnamed
        ? `Declare '${arg.written}' \`mut\`.`
        : `Declare '${arg.written}' \`mut\`, or declare the C parameter const.`,
    };
  }

  /** What E0900 calls a parameter with no one pointee: C++ has references */
  private static kindOf(
    parameter: ICCalleeSignature["parameters"][number],
  ): string {
    if (parameter.isArray) return "an array";
    return "isReference" in parameter && parameter.isReference === true
      ? "a reference"
      : "a pointer";
  }

  /**
   * ADR-046: a C string, whose characters are C's and cnx never writes, by
   * its C type (`CPointerParameter.valueType`, `const char*`): a `cstring`,
   * or a string literal C takes as itself, whose characters ADR-046 names
   * as C's too (#2205: C++ rejects one for a `char*`). A literal that fills
   * an array is copied into it (ADR-035), so its characters are the
   * array's. Null for any other value
   */
  private cStringType(
    value: TExpression,
    positions: IValuePositions,
  ): string | null {
    if (ExpressionShape.isStringLiteral(value)) {
      const position = ValuePositions.at(positions.positions, value);
      return position.dimensions.length > position.listDepth
        ? null
        : "const char*";
    }
    const typed = OperandTyper.typeOf(value, this.context);
    return typed?.typeName === "cstring"
      ? CPointerParameter.valueType(typed, typed.typeName)
      : null;
  }

  /**
   * E0900 (#2348 review), the one decision: a C string landing where C may
   * write its characters -- a place whose C type is a `char*` that is not
   * const (`CLandingType`), or an argument a C callee may write the
   * characters of (`CArgumentWrite.mayWritePointee`: `void*`, `...`, every
   * overload, `char **`). `mut` reassigns a `cstring`, and never writes its
   * characters (ADR-046), so its address to a `const char **` is no landing.
   * A concatenation's part is copied into the string it builds (ADR-045),
   * and lands nowhere as itself.
   */
  public checkCStringLandings(): void {
    const positions = this.positions;
    const parts = new Set(
      [...positions.sites.keys()]
        .filter((value) => value.kind === "binary")
        .flatMap((value) => OperandTyper.valueLeafExpressions(value)),
    );
    for (const [value, site] of positions.sites) {
      // A ternary's arms are sites of their own: judging it too reports one write three times
      const cType = this.cStringType(value, positions);
      if (
        !CLandingType.isLanding(site.site) ||
        value.kind === "ternary" ||
        parts.has(value) ||
        cType === null
      ) {
        continue;
      }
      const landing = CLandingType.of(value, positions, this.context);
      const argument = CLandingType.cArgumentOf(value, positions, this.context);
      const writable =
        landing !== null &&
        CStringArgument.isWritableCharPointer(landing.read, this.context);
      if (
        !writable &&
        (argument === null ||
          !CArgumentWrite.mayWritePointee(
            argument.callee,
            argument.index,
            cType,
            this.context,
          ))
      ) {
        continue;
      }
      const place = CPointerArgumentCheck.placeOf(
        site.site,
        argument?.callee.name ?? null,
      );
      this.landed.add(value);
      this.found.push({
        code: "E0900",
        span: value.span,
        message:
          writable && landing !== null
            ? `'${value.written}' is a C string, whose characters cnx does not write, and ${place} is a '${landing.type}' C may write through`
            : `'${value.written}' is a C string, whose characters cnx does not write, and ${place} is one C may write through`,
        helpText: `A cstring is const char* (ADR-046), \`mut\` or not: declare the C type const char*, or copy '${value.written}' into a \`mut\` string<N> and use that.`,
        severity: "error",
      });
    }
  }

  /** Where a value lands, as E0900 names it */
  private static placeOf(site: TValueSite, cCallee: string | null): string {
    switch (site.kind) {
      case "declaration":
        return `'${site.declaration.name}'`;
      case "assignment":
        return `'${site.assignment.target.written}'`;
      case "return":
        return `the return of '${site.function.name}'`;
      case "field":
        return `field '${site.field}'`;
      case "argument":
        return `argument ${site.argument + 1} of '${cCallee ?? site.call.primary.written}'`;
      default:
        return "its place";
    }
  }

  /**
   * The C type of what an argument hands over: a cnx value's, a header
   * object's (#1978), or a struct a header's call returns. Null for a value
   * cnx gives no C type, such as the pointer a header's call returns: C
   * passes it as it is.
   */
  private objectTypeOf(arg: TExpression): string | null {
    return CPointerArgumentAnalyzer.cTypeOf(
      OperandTyper.typeOf(arg, this.context),
    );
  }

  /**
   * E0948 (#2348 review): a string built for a C function that returns a
   * pointer that can point at characters (`CStringArgument.mayPointInto`).
   * The temporary lives only as long as the statement's block, and the
   * pointer -- what `strstr` or `strchr` return, or a typedef of one -- may
   * point into it. A `FILE*` cannot.
   */
  private rejectsPointerResult(
    arg: TExpression,
    callee: ICCallee,
    reached: readonly ICCalleeSignature[],
    index: number,
  ): boolean {
    if (
      !reached.some((signature) =>
        CStringArgument.mayPointInto(signature.returnType, this.context),
      )
    ) {
      return false;
    }
    this.found.push({
      code: "E0948",
      span: arg.span,
      aboutItsPosition: true,
      message: `'${callee.name}' returns a pointer, which may point into the string built for '${arg.written}', parameter ${index + 1}; that string does not outlive its block`,
      helpText: `ADR-045: copy '${arg.written}' into a string<N> first, and pass that.`,
    });
    return true;
  }

  /**
   * E0947 (#2348 review): a concatenation or a substring passed to a C
   * `char*` is built into a temporary at the sum of its parts' capacities
   * (ADR-045), so each whole part needs one. A substring's length is E0922's.
   */
  private rejectsUnknownLength(
    arg: TExpression,
    callee: ICCallee,
    index: number,
  ): boolean {
    const form = StringValueForm.of(arg, this.context);
    const parts =
      form.kind === "concat"
        ? form.parts
        : form.kind === "substring"
          ? [form.part]
          : [];
    const unknown = parts.find(
      (part): part is Extract<TStringPart, { kind: "whole" }> =>
        part.kind === "whole" &&
        StringValueForm.partCapacity(part, this.context, () => null) === null,
    );
    if (unknown === undefined) return false;
    this.found.push({
      code: "E0947",
      span: arg.span,
      aboutItsPosition: true,
      message: `The length of '${unknown.value.written}' is not known, so '${arg.written}' cannot be built for parameter ${index + 1} of '${callee.name}'`,
      helpText: `ADR-045: copy '${unknown.value.written}' into a string<N> first, and pass the concatenation of that.`,
    });
    return true;
  }

  /** E0895, when the argument is not what the pointer points to */
  private rejectsType(
    arg: TExpression,
    name: string,
    index: number,
    pointee: string,
  ): boolean {
    const argType = this.objectTypeOf(arg);
    if (
      argType === null ||
      CPointerParameter.pointsToA(argType, pointee, this.context.symbolTable) ||
      this.isPointerTo(argType, pointee)
    ) {
      return false;
    }
    this.found.push({
      code: "E0895",
      span: arg.span,
      message: `'${arg.written}' is ${argType}, and parameter ${index + 1} of '${name}' points to ${pointee}`,
      helpText: `A C pointer parameter takes an object of the type it points to; pass a ${pointee}, or an array of them.`,
      severity: "error",
    });
    return true;
  }

  /**
   * E0895 (review of #2745): a struct or a number, which is no pointer, for
   * a parameter two or more pointers deep. Its address is one pointer deep,
   * so neither it nor its address is what the callee takes: a `Point` for a
   * `PointRef*` or a `Point**`. Any value C holds as a pointer -- a C string
   * (`const char*`), an array, a handle, a typedef of a pointer, a function,
   * a variable a C function returning `T*` initializes -- is left to
   * `CArgumentAddress`, which passes it or its address.
   */
  private rejectsNoPointer(
    arg: TExpression,
    paramType: string,
    index: number,
    name: string,
  ): boolean {
    const symbols = this.context.symbolTable;
    if (CPointerParameter.depthOf(paramType, symbols) < 2) return false;
    const typed = OperandTyper.typeOf(arg, this.context);
    const typeName = typed?.typeName ?? null;
    const cType = CHandleArgument.cTypeOf(arg, this.context);
    if (
      typed === null ||
      typeName === null ||
      cType === null ||
      typed.form.kind === "literal" ||
      typed.dimensions.length > 0 ||
      CPointerParameter.depthOf(cType, symbols) > 0 ||
      NumberPointerConversion.handleOf(typed) !== null ||
      NumberPointerConversion.declaredPointer(typed, this.context) !== null ||
      !(
        this.isStruct(typeName) ||
        NumberPointerConversion.numberName(arg, typed, this.context) !== null
      )
    ) {
      return false;
    }
    // As the header spells it: `PointRef*` points to `PointRef`
    const pointsTo = CPointerParameter.pointeeText(paramType, symbols);
    this.found.push({
      code: "E0895",
      span: arg.span,
      message: `'${arg.written}' is ${cType}, and parameter ${index + 1} of '${name}' points to ${pointsTo}`,
      helpText: `A C pointer parameter takes an object of the type it points to; pass a ${pointsTo}.`,
      severity: "error",
    });
    return true;
  }

  /**
   * #2541: an argument whose type is a typedef of a pointer is that pointer,
   * which a parameter of the same pointer takes as it is: a `PointRef` for a
   * `Point*`, as 2.2 writes it (`CArgumentAddress`). A typedef of a pointer
   * to a function is one too: a `HandlerPointer` points to a `Handler`
   * (`CPointerParameter.pointsTo`).
   */
  private isPointerTo(argType: string, pointee: string): boolean {
    return CPointerParameter.takesAddressOf(
      argType,
      pointee,
      CPointerParameter.depthOf(pointee, this.context.symbolTable),
      this.context,
    );
  }

  /**
   * Whether a parameter takes a pointer `rejectsPointer` judges: one C
   * declares a pointer, typedefs followed, to anything but a function, whose
   * argument the callback rules judge (E0879). An array parameter takes a
   * whole array (ADR-035), and a C++ reference the caller's own object.
   */
  private judgesPointer(
    parameter: ICCalleeSignature["parameters"][number],
  ): boolean {
    const symbols = this.context.symbolTable;
    return (
      !parameter.isArray &&
      !("isReference" in parameter && parameter.isReference === true) &&
      CPointerParameter.depthOf(parameter.type, symbols) > 0 &&
      CPointerParameter.readingOf(parameter, symbols) === null
    );
  }

  /**
   * The parameter each declaration the call can reach has for argument
   * `index`. The function a C function pointer points to has one, which 2.1's
   * walk stored on the argument's site
   */
  private passedParameters(
    callee: ICCallee,
    reached: readonly ICCalleeSignature[],
    index: number,
    arg: TExpression,
  ): (IPassedParameter | null)[] {
    if (callee.isValue) {
      const { site } = ValuePositions.siteOf(this.positions.sites, arg);
      invariant(site.kind === "argument", "an argument stands at its call");
      return [site.pointedParameter];
    }
    return reached.map((signature) => {
      const declared = signature.parameters[index];
      return declared === undefined
        ? null
        : {
            declared,
            passedFor: HeldCPointer.parameterFor(declared, arg, this.context),
          };
    });
  }

  /**
   * The pointer parameter each overload the call can reach declares for one
   * argument (`passedParameters`), when every one declares one this rule
   * judges. Null when any does not -- a pointer to a function, a reference,
   * an array, a number, a `...` -- since that overload may take the argument
   * in a way the rule does not read, so it rules nothing out (#2783).
   */
  private judgedPointerParameters(
    passed: readonly (IPassedParameter | null)[],
  ): ICCalleeSignature["parameters"][number][] | null {
    const judged = passed
      .map((parameter) => parameter?.passedFor)
      .filter(
        (parameter): parameter is NonNullable<typeof parameter> =>
          parameter !== undefined && this.judgesPointer(parameter),
      );
    return judged.length > 0 && judged.length === passed.length ? judged : null;
  }

  /**
   * E0895 (#2774, #2777, #2783): a value C holds as a pointer, for a call
   * none of whose overloads takes it as it is or by its address -- a `Dev`
   * handle for a `Widget **`, a callback for a pointer to a pointer to
   * another function type, a `Gadget` handle for `pick(Widget*)` and
   * `pick(Dev*)`. It judges the pointer 2.1 decided the value is held as
   * (`HeldCPointer`), which 2.2 takes `&` from as well: `argumentMatch`
   * finds no "mismatch" wherever `CPointerParameter.takesAddressOf` takes
   * the address. Where the run cannot say, the pair is C's.
   */
  private rejectsPointer(
    arg: TExpression,
    parameters: readonly ICCalleeSignature["parameters"][number][],
    held: IHeldCPointer,
    index: number,
    name: string,
  ): boolean {
    if (
      parameters.some(
        (parameter) =>
          CPointerParameter.argumentMatch(
            parameter.type,
            held.cType,
            held.depth,
            this.context,
          ) !== "mismatch",
      )
    ) {
      return false;
    }
    const taken = [
      ...new Set(parameters.map(CPointerParameter.spelledWithConst)),
    ].join(", ");
    const passed = `A pointer is passed as it is, or by its address to a parameter one pointer deeper; neither '${arg.written}' nor its address is`;
    const only = parameters.length === 1 ? parameters[0] : undefined;
    this.found.push({
      code: "E0895",
      span: arg.span,
      message:
        only === undefined
          ? `'${arg.written}' is ${held.cType}, and no overload of '${name}' this call can reach takes it as argument ${index + 1}`
          : `'${arg.written}' is ${held.cType}, and parameter ${index + 1} of '${name}' points to ${CPointerParameter.pointeeText(only.type, this.context.symbolTable)}`,
      helpText:
        only === undefined
          ? `${passed} any of the parameters the overloads take there: ${taken}.`
          : `${passed} the parameter's ${taken}.`,
      severity: "error",
    });
    return true;
  }

  /**
   * A C pointer passed for an array parameter, which is `pointer` in C, each
   * arm of a ternary on its own: E0895 where it points to another type, as
   * for a pointer parameter, or to a `volatile` one the callee would read as
   * plain; E0900 where it points to const and the callee may write it. Null
   * from `lostQualifier` is also a header whose `const` cnx did not read, a
   * C++ one's, which the C++ compiler refuses.
   */
  private rejectsPointerForArray(
    arg: TExpression,
    parameter: ICCalleeSignature["parameters"][number],
    pointer: ICCalleeSignature["parameters"][number],
    index: number,
    callee: ICCallee,
  ): boolean {
    const before = this.found.length;
    for (const { value, held } of HeldCPointer.passedForArray(
      arg,
      this.context,
    )) {
      if (this.rejectsPointer(value, [pointer], held, index, callee.name)) {
        continue;
      }
      const lost = CPointerParameter.lostQualifier(
        held.cType,
        parameter,
        this.context,
      );
      if (lost === null) continue;
      const declaredAt = BindingSite.ofCName(
        callee.name,
        this.context,
        "function",
      );
      this.found.push(
        lost === "const"
          ? {
              code: "E0900",
              span: value.span,
              message: `'${value.written}' is ${held.cType}, a pointer to const, and parameter ${index + 1} of '${callee.name}' is an array '${callee.name}' may write through`,
              helpText: `Pass a \`mut\` array, or declare the C parameter const.`,
              severity: "error",
              declaredAt,
            }
          : {
              code: "E0895",
              span: value.span,
              message: `'${value.written}' is ${held.cType}, a pointer to volatile, and parameter ${index + 1} of '${callee.name}' is an array that is not`,
              helpText: `Copy the values into an array and pass that, or declare the C parameter volatile.`,
              severity: "error",
              declaredAt,
            },
      );
    }
    return this.found.length > before;
  }
}

class CPointerArgumentAnalyzer {
  constructor(private readonly context: IAnalysisContext) {}

  public analyze(
    program: IProgramSyntax,
    positions: IValuePositions,
    held: ReadonlyMap<TExpression, IHeldCPointer | null>,
  ): IBaseAnalysisError[] {
    const check = new CPointerArgumentCheck(this.context, held, positions);
    check.checkCStringLandings();
    for (const expr of ExpressionNodes.ofProgram(program)) {
      check.checkExpression(expr);
    }
    return check.errors().sort(SourceOrder.bySpan);
  }

  /** A declared value's C type -- an array's is its element's -- or null */
  static cTypeOf(typed: IOperandType | null): string | null {
    const form = typed?.form.kind;
    if ((form !== "declared" && form !== "foreign") || !typed?.typeName) {
      return null;
    }
    // A sized string, or main's unsized `string args[]` element, is char's
    if (typed.stringCapacity !== null || typed.typeName === "string") {
      return "char";
    }
    // ADR-046: a C string is the pointer to char itself (#2348)
    if (typed.typeName === "cstring") return "char";
    return CPointerParameter.valueType(typed, typed.typeName);
  }
}

export default CPointerArgumentAnalyzer;
