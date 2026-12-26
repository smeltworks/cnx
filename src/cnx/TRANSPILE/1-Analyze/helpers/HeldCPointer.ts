import type IHeldCPointer from "../../../types/IHeldCPointer";
import type IOperandType from "../../../types/IOperandType";
import type IValueSite from "../../../types/IValueSite";
import type TExpression from "../../../types/syntax/TExpression";
import CallParameter from "../../../utils/CallParameter";
import CPointerParameter from "../../../utils/CPointerParameter";
import ExpressionShape from "../../../utils/ExpressionShape";
import OperandTyper from "../../../utils/OperandTyper";
import ParameterByValue from "../../../utils/ParameterByValue";
import invariant from "../../../utils/invariant";
import type IAnalysisContext from "../types/IAnalysisContext";
import ArgumentSites from "./ArgumentSites";
import CHandleArgument from "./CHandleArgument";
import HeaderVariable from "./HeaderVariable";
import NumberPointerConversion from "./NumberPointerConversion";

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
   * rows is a pointer to an array, which cnx compares with no other, and one
   * that would take the argument's address is no array of it.
   */
  static parameterFor<
    TParameter extends Parameters<typeof CallParameter.asPassed>[0],
  >(
    parameter: TParameter,
    argument: TExpression,
    context: IAnalysisContext,
  ): TParameter {
    if (
      parameter.arrayDimensions?.length !== 1 ||
      !CallParameter.takesWholeArray(parameter, context) ||
      !HeldCPointer.isPointerInC(argument, context)
    ) {
      return parameter;
    }
    const passed = CallParameter.asPassed(parameter);
    const held = HeldCPointer.decide(
      ExpressionShape.unparenthesized(argument),
      context,
    );
    return held !== null &&
      typeof passed.type === "string" &&
      CPointerParameter.takesAddressOf(
        passed.type,
        held.cType,
        held.depth,
        context,
      )
      ? parameter
      : passed;
  }

  /**
   * Whether each value `argument` lands as is one C holds as a pointer, or a
   * header's that cnx reads no type of, a pointer among them: `box->data`,
   * the result of a `uint8_t *get_data(void)`. C judges the type of those.
   */
  private static isPointerInC(
    argument: TExpression,
    context: IAnalysisContext,
  ): boolean {
    return NumberPointerConversion.landing(argument).every((value) => {
      const typed = OperandTyper.typeOf(value, context);
      return (
        typed?.cPointer === true ||
        (typed === null && HeaderVariable.isRootOf(value, context)) ||
        HeldCPointer.decide(value, context) !== null
      );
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
