import BindingSite from "../../../utils/BindingSite";
import CStringArgument from "../../../utils/CStringArgument";
import TypeResolver from "../../../utils/TypeResolver";
import invariant from "../../../utils/invariant";
import type IOperandType from "../../../types/IOperandType";
import type ISourceSite from "../../../types/ISourceSite";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import ISR_TYPE_NAME from "../../../utils/constants/ISR_TYPE_NAME";
import type TExpression from "../../../types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../types/syntax/TPostfixOpSyntax";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";
import type IComparedArm from "../types/IComparedArm";
import type ICStringParameterMismatch from "../types/ICStringParameterMismatch";
import type ITypeAssignmentReport from "../types/ITypeAssignmentReport";
import type TTypeAssignmentVerb from "../types/TTypeAssignmentVerb";
import FunctionReference from "./FunctionReference";
import FunctionTypeFacts from "./FunctionTypeFacts";

const NOMINAL_HELP =
  "A function used as a struct field's type is its own callback type; only a function that is not itself a type may stand in for another (ADR-029).";

/**
 * ADR-029's two errors about a function in a place of a function type, which
 * `ValidTypeAssignment` decides for every place a value lands (#1498): an
 * initializer, an assignment, a return, an argument, a field, an element and
 * a cast's operand.
 *
 * - E0879: the function's type is not the function type the place takes: a
 *   cnx callback type's signature as declared, or a C function type by C type
 *   identity (`FunctionTypeFacts`). ADR-040's `ISR` takes a `void()`.
 * - E0880: a value of a callback type a struct's field has, which is its own
 *   type, where another cnx callback type goes (ADR-029 §2).
 *
 * Each error is about the declaration of the place's function type: the cnx
 * callback type's, or a C typedef's; the built-in `ISR` has none.
 *
 * A comparison (`=`, `!=`) holds a function to the same, and to E0978 for a
 * number beside it (`FunctionComparison`): each of its errors is about the
 * function the arm it is compared with names, or the function type that arm
 * is a value of.
 */
class CallbackConversion {
  static otherSignature(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    const writable = CallbackConversion.cstringIntoWritable(report, context);
    if (writable !== null) {
      return {
        code: "E0879",
        span: report.leaf.span,
        message: `Function '${report.written}' returns a cstring, which is const char*, and the place it is given to calls it as returning '${writable}'`,
        helpText:
          "A cstring is const char*, `mut` or not (ADR-046): declare the C function pointer's return const char*.",
        ...CallbackConversion.about(report, context),
      };
    }
    const parameter = CallbackConversion.cstringParameterMismatch(
      report,
      context,
    );
    if (parameter !== null) {
      const what = parameter.isArray ? "an array of cstring" : "a cstring";
      const rule = parameter.isArray
        ? "An array of cstring is a pointer to its elements, which are const unless the parameter is `mut` (ADR-071)"
        : "A cstring is const char*, `mut` or not (ADR-046)";
      return {
        code: "E0879",
        span: report.leaf.span,
        message: `Function '${report.written}' takes parameter '${parameter.name}' as ${what}, which is ${parameter.own}, and the place it is given to calls it as taking '${parameter.taken}'`,
        helpText: `${rule}: declare the C function pointer's parameter ${parameter.own}.`,
        ...CallbackConversion.about(report, context),
      };
    }
    const placeType = CallbackConversion.placeType(report);
    // A value of a function type is named by its type, as a function is by
    // its own signature
    const what = FunctionTypeFacts.namesFunction(report.leaf, context)
      ? `Function '${report.written}' signature does not match`
      : `Value '${report.written}' of type '${CallbackConversion.valueType(report, context)}' does not match`;
    return {
      code: "E0879",
      span: report.leaf.span,
      message: `${what} callback type '${placeType}'`,
      helpText:
        "A callback must match its type's signature exactly: return type, parameter count, and each parameter's type, const-ness and array-ness (ADR-029).",
      ...CallbackConversion.about(report, context),
    };
  }

  /**
   * ADR-046 (#2348 review): the `char*` C may write through that a place
   * calls a function returning a `cstring` as returning, which E0879 names;
   * null for any other pair. Read off the pair's function facts (#1498) --
   * the ones `FunctionTypeFacts.matchOf` just judged -- not resolved again
   * from the value's type.
   */
  private static cstringIntoWritable(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): string | null {
    const definer = report.facts.value.function[0]?.callbackType;
    const returns =
      definer?.kind === "function"
        ? TypeResolver.getTypeName(definer.returnType)
        : null;
    const called = report.facts.place.function?.cType?.result ?? null;
    return returns === "cstring" &&
      called !== null &&
      CStringArgument.isWritableCharPointer(called, context)
      ? called
      : null;
  }

  /**
   * #1609 (ADR-046, the parameter direction of the rule above): the `cstring`
   * parameter the place takes another C type for, which E0879 names; null when
   * there is none. The verdict asks the same question (`FunctionTypeFacts`),
   * so the message cannot drift from the decision
   */
  private static cstringParameterMismatch(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): ICStringParameterMismatch | null {
    const place = report.facts.place.function;
    if (place === null) return null;
    return (
      report.facts.value.function
        .map((own) =>
          FunctionTypeFacts.cstringParameterMismatch(own, place, context),
        )
        .find((parameter) => parameter !== null) ?? null
    );
  }

  /**
   * E0879 at a comparison (`=`, `!=`): `arm` is of another function type
   * than `holder`, the arm it is compared with (`FunctionComparison`)
   */
  static comparedWithOther(
    arm: IComparedArm,
    holder: IComparedArm,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    const what = arm.isName
      ? `Function '${arm.leaf.written}' signature does not match`
      : `Value '${arm.leaf.written}' of type '${CallbackConversion.typeOf(arm, context)}' does not match`;
    const other = holder.isName
      ? `function '${holder.leaf.written}'`
      : `callback type '${CallbackConversion.typeOf(holder, context)}' of '${holder.leaf.written}'`;
    return {
      code: "E0879",
      span: arm.leaf.span,
      message: `${what} ${other}, which it is compared with`,
      helpText:
        "A function is compared only with a function or a callback of its own signature: return type, parameter count, and each parameter's type, const-ness and array-ness (ADR-029).",
      ...CallbackConversion.aboutCompared(holder, context),
    };
  }

  /**
   * E0880 at a comparison: `name` is a callback type, and `value` is of
   * another, so it never holds that function (ADR-029 §2)
   */
  static comparedNominal(
    name: IComparedArm,
    value: IComparedArm,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    return {
      code: "E0880",
      span: name.leaf.span,
      message: `Cannot compare '${name.leaf.written}' with '${value.leaf.written}' (expected ${CallbackConversion.typeOf(value, context)} type, got ${CallbackConversion.typeOf(name, context)} type - nominal typing)`,
      helpText: `${NOMINAL_HELP} A value of one callback type never holds another's function, so the two are never equal.`,
      ...CallbackConversion.aboutCompared(value, context),
    };
  }

  /**
   * E0978 at a comparison: `arm` is a number, beside `holder`, which is a
   * function or holds one
   */
  static comparedValue(
    arm: IComparedArm,
    holder: IComparedArm,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    const other = holder.isName ? "function " : "";
    return {
      code: "E0978",
      span: arm.leaf.span,
      message: `Cannot compare '${arm.leaf.written}' with ${other}'${holder.leaf.written}': a function is compared only with a function (ADR-029)`,
      helpText: `Compare it with a function of its signature, or call it to compare its result: ${holder.leaf.written}(...)`,
      ...CallbackConversion.aboutCompared(holder, context),
    };
  }

  /**
   * E0978 at a comparison: `arm` is a name a C++ run's overloads share, and
   * `beside`, the arm that would pick one of them, has no one C function
   * type 2.1 reads: it is such a name too, a function whose header 2.1 reads
   * no type from, or no function. C++ has no function to compare, and cnx no
   * cast to write that picks one. The name is a header's, so the error is
   * about its own position
   */
  static comparedUnpicked(
    arm: IComparedArm,
    beside: IComparedArm,
  ): IBaseAnalysisError {
    const name = arm.leaf.written;
    return CallbackConversion.unpicked(arm.leaf, {
      cannot: `Cannot compare '${name}' with '${beside.leaf.written}'`,
      picker: `'${beside.leaf.written}'`,
      help: `Compare '${name}' with a value of a callback type, or with a function of one signature: its type picks the function the name is.`,
    });
  }

  /**
   * E0978 at a landing: `arm`, an arm of a ternary, is a name a C++ run's
   * overloads share, and 2.1 reads no C function type of the place the
   * ternary lands in. C++ picks a function for a name that lands in a place
   * itself, and none for an arm of `?:`, so the place is one a comparison
   * rejects the name beside (`comparedUnpicked`)
   */
  static landedUnpicked(
    arm: TExpression,
    verb: TTypeAssignmentVerb,
  ): IBaseAnalysisError {
    return CallbackConversion.unpicked(arm, {
      cannot: `Cannot ${verb} '${arm.written}' from an arm of a ternary`,
      picker: "the place it lands in",
      help: `Choose with an if statement, and ${verb} '${arm.written}' on its own: C++ picks the function by the place the name lands in.`,
    });
  }

  /**
   * E0978 for a name a C++ run's overloads share that nothing picks a
   * function of, in the one wording its two sites share. The name is a
   * header's, so the error is about its own position
   */
  private static unpicked(
    leaf: TExpression,
    text: {
      readonly cannot: string;
      readonly picker: string;
      readonly help: string;
    },
  ): IBaseAnalysisError {
    return {
      code: "E0978",
      span: leaf.span,
      message: `${text.cannot}: C++ overloads share the name '${leaf.written}', and cnx reads no one function type of ${text.picker} that picks among them (ADR-029)`,
      helpText: text.help,
      aboutItsPosition: true,
    };
  }

  /**
   * Where the function type a comparison judges by is declared: the
   * function `holder` names, or the function type it is a value of;
   * undefined where no declaration names it
   */
  static comparedSite(
    holder: IComparedArm,
    context: IAnalysisContext,
  ): ISourceSite | undefined {
    const [held] = holder.types;
    return holder.isName
      ? BindingSite.ofCName(held.calledAs, context)
      : CallbackConversion.functionTypeSite(
          held.callbackType,
          CallbackConversion.typed(holder).typeName,
          context,
        );
  }

  /**
   * Where the function type a place takes is declared: its cnx callback
   * type's, or a C typedef's it is of; undefined for `ISR`, and for a C
   * type no typedef names
   */
  static placeSite(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): ISourceSite | undefined {
    return CallbackConversion.functionTypeSite(
      report.facts.place.function?.callbackType ?? null,
      CallbackConversion.placeType(report),
      context,
    );
  }

  /**
   * The declaration an error at a comparison is about, as one about a place
   * is: the function `holder` names, or the function type it is a value of
   */
  private static aboutCompared(
    holder: IComparedArm,
    context: IAnalysisContext,
  ): Pick<IBaseAnalysisError, "declaredAt" | "aboutItsPosition"> {
    return CallbackConversion.aboutDeclaration(
      CallbackConversion.comparedSite(holder, context),
    );
  }

  /** The function type of an arm 2.1 typed as a function, as written */
  private static typeOf(arm: IComparedArm, context: IAnalysisContext): string {
    return CallbackConversion.functionTypeText(
      CallbackConversion.typed(arm),
      context,
    );
  }

  /** The type of an arm that is a function, which 2.1 typed */
  private static typed(arm: IComparedArm): IOperandType {
    invariant(arm.type !== null, "a value judged as a function is typed");
    return arm.type;
  }

  static nominalCallback(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): IBaseAnalysisError {
    return {
      code: "E0880",
      span: report.leaf.span,
      message: `${CallbackConversion.lands(report)} ${CallbackConversion.slot(report, context)} (expected ${report.placeText} type, got ${CallbackConversion.valueType(report, context)} type - nominal typing)`,
      helpText: NOMINAL_HELP,
      ...CallbackConversion.about(report, context),
    };
  }

  /**
   * The function type the place takes, as its author writes it: a cnx
   * callback type's name, `ISR`, or a C type
   */
  private static placeType(report: ITypeAssignmentReport): string {
    const place = report.facts.place.function;
    return place?.callbackType === null
      ? (report.place?.typeName ?? report.placeText)
      : report.placeText;
  }

  /**
   * The declaration an error about the place is about: its cnx callback
   * type's, or a C typedef's it is of; its own position for `ISR`, and for
   * a C type no typedef names
   */
  private static about(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): Pick<IBaseAnalysisError, "declaredAt" | "aboutItsPosition"> {
    return CallbackConversion.aboutDeclaration(
      CallbackConversion.placeSite(report, context),
    );
  }

  /**
   * Where a function type is declared: the cnx callback type's function, or
   * the C typedef a C type is of; undefined for `ISR`, and for a C type no
   * typedef names
   */
  private static functionTypeSite(
    callbackType: IFunctionSymbol | null,
    typeName: string | null,
    context: IAnalysisContext,
  ): ISourceSite | undefined {
    if (callbackType?.name === ISR_TYPE_NAME) return undefined;
    return callbackType === null
      ? BindingSite.ofCName(typeName, context)
      : BindingSite.ofSymbol(callbackType);
  }

  /** An error about a declaration, or about its own position where it has none */
  private static aboutDeclaration(
    declaredAt: ISourceSite | undefined,
  ): Pick<IBaseAnalysisError, "declaredAt" | "aboutItsPosition"> {
    return declaredAt === undefined
      ? { aboutItsPosition: true }
      : { declaredAt };
  }

  /** How E0880 says the value lands: `Cannot assign 'f' to` */
  private static lands(report: ITypeAssignmentReport): string {
    const value = `'${report.written}'`;
    switch (report.verb) {
      case "pass":
        return `Cannot pass ${value} as`;
      case "return":
        return `Cannot return ${value} from`;
      default:
        return `Cannot ${report.verb} ${value} to`;
    }
  }

  /** The place E0880 names: the variable, field or parameter it lands in */
  private static slot(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): string {
    const site = report.site;
    switch (site?.kind) {
      case "declaration":
        return `callback variable '${site.declaration.name}'`;
      case "assignment":
        return CallbackConversion.describeTarget(site.assignment.target);
      case "field":
        return `callback field '${site.field}'`;
      case "return":
        return `function '${site.function.name}'`;
      case "argument": {
        const call = FunctionReference.callsIn(site.call, context).find(
          (chainCall) => chainCall.callAt === site.op,
        );
        const parameter = call?.callee?.parameters[site.argument];
        if (call !== undefined && parameter !== undefined) {
          return `parameter '${parameter.name}' of function '${call.calledAs}'`;
        }
        return `callback type '${report.placeText}'`;
      }
      default:
        return `callback type '${report.placeText}'`;
    }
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

  /**
   * The value's function type as its author writes it: a cnx callback type's
   * name, or the C type of a C function pointer
   */
  private static valueType(
    report: ITypeAssignmentReport,
    context: IAnalysisContext,
  ): string {
    return CallbackConversion.functionTypeText(
      CallbackConversion.functionValue(report),
      context,
    );
  }

  /**
   * A function type as its author writes it: a cnx callback type's name, or
   * the C type of a C function pointer
   */
  private static functionTypeText(
    type: IOperandType,
    context: IAnalysisContext,
  ): string {
    const name = type.callbackTypeName;
    if (name !== null) {
      const callbackType = context.program.symbolByCName(name);
      invariant(
        callbackType !== undefined,
        "a callback type is a function the run declares",
      );
      return callbackType.cnxScopedName;
    }
    // A value of a function type that no cnx callback type names is a C
    // function pointer, typed by its C type's name (`clock_fn`, `ISR`)
    invariant(
      type.typeName !== null,
      "a C function-pointer value is typed by its C type's name",
    );
    return type.typeName;
  }

  /**
   * The function the two errors judge: a value is judged against a function
   * type only once it is typed as a function (`FunctionTypeFacts.matchOf`)
   */
  private static functionValue(report: ITypeAssignmentReport): IOperandType {
    invariant(
      report.value.kind === "typed",
      "a value judged against a function type is typed",
    );
    return report.value.type;
  }
}

export default CallbackConversion;
