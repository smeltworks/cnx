import type IHeldCPointer from "../../../types/IHeldCPointer";
import type IOperandType from "../../../types/IOperandType";
import type IValueSite from "../../../types/IValueSite";
import type ICParameterInfo from "../../../types/symbols/c/ICParameterInfo";
import type ICppParameterInfo from "../../../types/symbols/cpp/ICppParameterInfo";
import type TExpression from "../../../types/syntax/TExpression";
import CallParameter from "../../../utils/CallParameter";
import CPointerParameter from "../../../utils/CPointerParameter";
import ExpressionShape from "../../../utils/ExpressionShape";
import OperandTyper from "../../../utils/OperandTyper";
import ParameterByValue from "../../../utils/ParameterByValue";
import invariant from "../../../utils/invariant";
import type IAnalysisContext from "../types/IAnalysisContext";
import type ICDeclaredValue from "../types/ICDeclaredValue";
import ArgumentSites from "./ArgumentSites";
import CHandleArgument from "./CHandleArgument";
import CDeclaredValue from "./CDeclaredValue";
import HeaderVariable from "./HeaderVariable";
import NumberPointerConversion from "./NumberPointerConversion";
import WrittenBinding from "../../../utils/WrittenBinding";

/** A parameter a header declares */
type THeaderParameter = ICParameterInfo | ICppParameterInfo;

/**
 * A value C holds as a pointer, and how many pointers deep (#2774, #2777):
 * one its C type spells -- a `cstring`, a typedef of a pointer, a callback,
 * a header's pointer variable -- a handle (ADR-030), a variable C holds
 * through a pointer though cnx spells its type without one (ADR-046), or a
 * parameter of a C function type, which C holds as a pointer to the
 * function (E0962: no other value has one).
 *
 * 2.1 decides it once for each argument, and E0895 and 2.2's `&` both read
 * that one answer (#2776 review: the two derived it apart, and a parameter
 * of a C function type was one pointer deep to 2.2 and none to E0895, so a
 * `Handler` passed for an `Other **` went to C with E0895 silent).
 */
class HeldCPointer {
  /** Each argument's, keyed as it is written inside its parentheses */
  static ofArguments(
    sites: ReadonlyMap<TExpression, IValueSite>,
    context: IAnalysisContext,
  ): ReadonlyMap<TExpression, IHeldCPointer | null> {
    const held = new Map<TExpression, IHeldCPointer | null>();
    for (const [argument] of ArgumentSites.of(sites)) {
      const value = ExpressionShape.unparenthesized(argument);
      held.set(value, HeldCPointer.decide(value, context));
    }
    return held;
  }

  /**
   * The parameter `argument` is passed for, as C takes it. An array parameter
   * takes a whole array of its shape (ADR-035), and is a pointer to its
   * element in C (C11 6.7.6.3p7), so a pointer of C's is passed for that
   * pointer: `const uint8_t* bytes` for `const uint8_t bytes[8]`. One of
   * rows is a pointer to an array, which cnx compares with no other.
   *
   * Every value the argument lands as must be one C passes so (`passesFor`).
   * A whole array, or a ternary of nothing else, is ADR-035's to judge.
   */
  static parameterFor<
    TParameter extends Parameters<typeof CallParameter.asPassed>[0],
  >(
    parameter: TParameter,
    argument: TExpression,
    context: IAnalysisContext,
  ): TParameter {
    return parameter.arrayDimensions?.length === 1 &&
      HeldCPointer.isHeaders(parameter) &&
      CallParameter.takesWholeArray(parameter, context) &&
      OperandTyper.arrayArms(argument, context) === null &&
      NumberPointerConversion.landing(argument).every((value) =>
        HeldCPointer.passesFor(value, parameter, context),
      )
      ? CallParameter.asPassed(parameter)
      : parameter;
  }

  /** Whether a parameter is a C or C++ header's, whose type is its spelling */
  private static isHeaders(
    parameter: Parameters<typeof CallParameter.asPassed>[0],
  ): parameter is THeaderParameter {
    return typeof parameter.type === "string";
  }

  /**
   * Whether C passes `value` for an array parameter: a pointer, or an array
   * of its size and element type. Another pointer is one still, which E0895
   * judges; one whose address the parameter would take is an element of the
   * array, and no array. A whole array in a ternary is only read, as in a
   * ternary of arrays (E0915).
   *
   * C passes a number too, as the address it is, so a value cnx reads no type
   * of is none. A C++ compiler refuses a number, and cnx reads no template's
   * members, so there `cells.data()` is left to it.
   */
  private static passesFor(
    value: TExpression,
    parameter: THeaderParameter,
    context: IAnalysisContext,
  ): boolean {
    const pointer = CallParameter.asPassed(parameter).type;
    const held = HeldCPointer.decide(value, context);
    if (held !== null) {
      return HeldCPointer.isNoElement(held, pointer, context);
    }
    const declared = CDeclaredValue.of(value, context);
    if (declared === null) {
      return HeldCPointer.isLeftToCpp(value, context);
    }
    const passed = HeldCPointer.ofDeclared(declared, context);
    if (passed === null) return false;
    if (declared.dimensions.length === 0) {
      return HeldCPointer.isNoElement(passed, pointer, context);
    }
    const [length] = declared.dimensions;
    const size = parameter.arrayDimensions?.[0];
    return (
      !(
        OperandTyper.typeOf(value, context) !== null &&
        CPointerParameter.writesThrough(parameter, context.symbolTable)
      ) &&
      (typeof length !== "number" ||
        typeof size !== "number" ||
        length === size) &&
      CPointerParameter.depthOf(pointer, context.symbolTable) ===
        passed.depth &&
      CPointerParameter.argumentMatch(
        pointer,
        passed.cType,
        passed.depth,
        context,
      ) !== "mismatch"
    );
  }

  /** Whether an array parameter, a `pointer` in C, would not take its address */
  private static isNoElement(
    held: IHeldCPointer,
    pointer: string,
    context: IAnalysisContext,
  ): boolean {
    return !CPointerParameter.takesAddressOf(
      pointer,
      held.cType,
      held.depth,
      context,
    );
  }

  /** The pointer C passes a declared value as: itself, or an array's first element's */
  private static ofDeclared(
    declared: ICDeclaredValue,
    context: IAnalysisContext,
  ): IHeldCPointer | null {
    const cType =
      declared.dimensions.length === 1 ? `${declared.type}*` : declared.type;
    return declared.dimensions.length > 1 ||
      !CDeclaredValue.isPointer(cType, context)
      ? null
      : { cType, depth: CPointerParameter.depthOf(cType, context.symbolTable) };
  }

  /**
   * Whether only the C++ compiler reads `value`'s type: one the typer leaves
   * untyped too, reached from a variable, or from anything a header declares
   * but an enum constant, which is a number
   */
  private static isLeftToCpp(
    value: TExpression,
    context: IAnalysisContext,
  ): boolean {
    if (
      !context.program.cppMode() ||
      OperandTyper.typeOf(value, context) !== null
    ) {
      return false;
    }
    const header = HeaderVariable.rootOf(value, context);
    if (header !== undefined) return header.kind !== "enum_member";
    const root = WrittenBinding.ofExpression(value, context)?.binding ?? null;
    return root?.kind === "local" || root?.kind === "variable";
  }

  /**
   * Each pointer `argument`, passed for an array parameter as `parameterFor`
   * says, hands C: a ternary's arms, each on its own. None for a value cnx
   * reads no type of.
   */
  static passedForArray(
    argument: TExpression,
    context: IAnalysisContext,
  ): { readonly value: TExpression; readonly held: IHeldCPointer }[] {
    return NumberPointerConversion.landing(argument).flatMap((value) => {
      const declared = CDeclaredValue.of(value, context);
      const held =
        HeldCPointer.decide(value, context) ??
        (declared && HeldCPointer.ofDeclared(declared, context));
      return held === null ? [] : [{ value, held }];
    });
  }

  /** Argument `value`'s, as `ofArguments` decided it */
  static of(
    held: ReadonlyMap<TExpression, IHeldCPointer | null>,
    value: TExpression,
  ): IHeldCPointer | null {
    const key = ExpressionShape.unparenthesized(value);
    const pointer = held.get(key);
    invariant(
      pointer !== undefined,
      "2.1 decided every argument's held C pointer",
    );
    return pointer;
  }

  /**
   * Null for a value C holds as no pointer. A whole array is one, though its
   * elements may be pointers: C passes the address of its first element. A
   * literal is one by its C type: a number, a `bool` and a `char` are no
   * pointer, and neither `C_NULL` nor a string literal is typed.
   */
  private static decide(
    value: TExpression,
    context: IAnalysisContext,
  ): IHeldCPointer | null {
    const typed = OperandTyper.typeOf(value, context);
    if (typed !== null && typed.dimensions.length > 0) return null;
    const cType = CHandleArgument.cTypeOfTyped(value, typed, context);
    if (cType === null) return null;
    const depth = CPointerParameter.valueDepth(
      cType,
      HeldCPointer.heldDepth(typed, context),
      context.symbolTable,
    );
    return depth > 0 ? { cType, depth } : null;
  }

  /**
   * How many pointers deep a value's holder makes it where its C type does
   * not say so (`CPointerParameter.valueDepth` adds what the type says): 1
   * for a handle, a variable C holds through a pointer, and a value of a C
   * function type; 0 for anything else, a C function's own name among them,
   * whose address is no pointer deeper than the function
   */
  private static heldDepth(
    typed: IOperandType | null,
    context: IAnalysisContext,
  ): number {
    if (typed === null) return 0;
    return NumberPointerConversion.handleOf(typed) !== null ||
      NumberPointerConversion.declaredPointer(typed, context) !== null ||
      HeldCPointer.isFunctionTypeParameter(typed, context)
      ? 1
      : 0;
  }

  /**
   * Whether a value is a parameter of a C function type, as 1.4 stamped it
   * on its function's settled parameter (`isCFunctionType`), which its
   * prototype is written from
   */
  private static isFunctionTypeParameter(
    typed: IOperandType,
    context: IAnalysisContext,
  ): boolean {
    const binding = typed.binding;
    if (binding?.kind !== "local" || binding.declaration.kind !== "parameter") {
      return false;
    }
    const declaration = binding.declaration;
    const frame = context.program.lexicalFrameAt(
      context.sourceFile,
      declaration.span,
    );
    invariant(
      frame.functionCName !== null,
      "a parameter is declared in its function's frame",
    );
    return ParameterByValue.settledParameters(
      frame.functionCName,
      context,
    ).some(
      (parameter) =>
        parameter.name === declaration.name &&
        parameter.isCFunctionType === true,
    );
  }
}

export default HeldCPointer;
