import OperandTyper from "../../../utils/OperandTyper";
import ValidTypeAssignment from "../../../utils/ValidTypeAssignment";
import type IFunctionForwarding from "../../../types/IFunctionForwarding";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";
import type IComparedArm from "../types/IComparedArm";
import type IFunctionComparison from "../types/IFunctionComparison";
import CallbackConversion from "./CallbackConversion";
import FunctionTypeFacts from "./FunctionTypeFacts";
import NumberPointerConversion from "./NumberPointerConversion";

const NOTHING: IFunctionComparison = { forwarded: [], errors: [] };

/**
 * ADR-029: what a comparison (`=`, `!=`) holds its operands to where one is
 * a function or a value of a function type. Every arm of both operands is
 * compared in C as one type -- a ternary's arms and a parenthesized value
 * are compared where the operand is -- so each is judged against one of
 * them, the holder: the first arm that is a value of a function type, or
 * the first that names a function where every arm names one.
 *
 * - E0879: an arm of another function type than the holder's, by the
 *   judgment a landing gets (`FunctionTypeFacts.matchOf`). C would compare
 *   two pointer types, which C++ rejects and C only warns of.
 * - The function cnx wrote: an arm that names a function of the holder's
 *   type under another C spelling of a number is compared as the function
 *   the holder was given (`FunctionForwarding`).
 * - E0978: an arm that is a number. `C_NULL` is ADR-046's null check and no
 *   number, and is not judged here.
 * - E0880: an arm that names a callback type, beside a value of another
 *   callback type on the other side of the operator: the value never holds
 *   that function (ADR-029 §2), so the comparison is never true. Two values
 *   of two callback types stay comparable, since both can hold one plain
 *   function (owner ruling on #2942, 2027-01-01).
 */
class FunctionComparison {
  static judge(
    left: TExpression,
    right: TExpression,
    context: IAnalysisContext,
  ): IFunctionComparison {
    const sides = [left, right].map((operand) =>
      NumberPointerConversion.landing(operand).map((leaf) =>
        FunctionComparison.armOf(leaf, context),
      ),
    );
    const arms = sides.flat();
    const holder = FunctionComparison.holderOf(arms);
    if (holder === null) return NOTHING;
    const forwarded: Array<readonly [TExpression, IFunctionForwarding]> = [];
    const errors: IBaseAnalysisError[] = [];
    const rejected = new Set<IComparedArm>();
    // The holder beside itself is of its own type
    for (const arm of arms) {
      const { forwarding, error } = FunctionComparison.judgeArm(
        arm,
        holder,
        context,
      );
      if (forwarding !== null) forwarded.push([arm.leaf, forwarding]);
      if (error !== null) {
        errors.push(error);
        rejected.add(arm);
      }
    }
    const [leftArms, rightArms] = sides;
    errors.push(
      ...FunctionComparison.otherCallbackTypes(
        leftArms,
        rightArms,
        rejected,
        context,
      ),
      ...FunctionComparison.otherCallbackTypes(
        rightArms,
        leftArms,
        rejected,
        context,
      ),
    );
    return { forwarded, errors };
  }

  private static armOf(
    leaf: TExpression,
    context: IAnalysisContext,
  ): IComparedArm {
    const type = OperandTyper.typeOf(leaf, context);
    return {
      leaf,
      type,
      types: FunctionTypeFacts.typesOf(leaf, type, context),
      isName: FunctionTypeFacts.namesFunction(leaf, context),
    };
  }

  /**
   * The arm every other is judged against: a value before a name, since a
   * name can be written as another function and a value cannot; null where
   * no arm is a function, which is no comparison of this rule's
   */
  private static holderOf(
    arms: ReadonlyArray<IComparedArm>,
  ): IComparedArm | null {
    const functions = arms.filter((arm) => arm.types.length > 0);
    return functions.find((arm) => !arm.isName) ?? functions[0] ?? null;
  }

  /**
   * One arm beside the holder. A holder that is a name a C++ run's overloads
   * share is of no one function type, so a function beside it is C++'s to
   * judge; a number is E0978 beside any
   */
  private static judgeArm(
    arm: IComparedArm,
    holder: IComparedArm,
    context: IAnalysisContext,
  ): {
    forwarding: IFunctionForwarding | null;
    error: IBaseAnalysisError | null;
  } {
    if (arm.types.length === 0) {
      const error = FunctionComparison.isNumber(arm, context)
        ? CallbackConversion.comparedValue(arm, holder, context)
        : null;
      return { forwarding: null, error };
    }
    if (holder.types.length !== 1) return { forwarding: null, error: null };
    const { signature, forwarding } = FunctionTypeFacts.matchOf(
      arm.types,
      holder.types[0],
      context,
    );
    const error =
      signature === "mismatch"
        ? CallbackConversion.comparedWithOther(arm, holder, context)
        : null;
    return { forwarding, error };
  }

  /**
   * Whether an arm that is no function is a number, as E0969 reads one
   * beside a C pointer: a literal, a value of a number's category, a bitmap,
   * or a constant 2.1 folds, such as a header's `#define NONE 0`. `C_NULL`
   * is none, and each other value has a rule of its own beside anything it
   * is not: an enum E0434's, a struct E0971's, a string E0929's
   */
  private static isNumber(
    arm: IComparedArm,
    context: IAnalysisContext,
  ): boolean {
    return (
      (arm.type?.enumTypeName ?? null) === null &&
      NumberPointerConversion.numberName(arm.leaf, arm.type, context) !== null
    );
  }

  /**
   * E0880 for each arm of `own` that names a callback type, beside the first
   * value of another callback type among `other`: one mistake, however many
   * arms show it. An arm E0879 already rejects is that one mistake
   */
  private static otherCallbackTypes(
    own: ReadonlyArray<IComparedArm>,
    other: ReadonlyArray<IComparedArm>,
    rejected: ReadonlySet<IComparedArm>,
    context: IAnalysisContext,
  ): IBaseAnalysisError[] {
    const values = other.filter((arm) => !arm.isName);
    return own
      .filter((arm) => arm.isName && !rejected.has(arm))
      .flatMap((name) => {
        const value = values.find((each) =>
          FunctionComparison.isOtherCallbackType(name, each, context),
        );
        return value === undefined
          ? []
          : [CallbackConversion.comparedNominal(name, value, context)];
      });
  }

  /** The landing's own question (`ValidTypeAssignment`), of a name beside a value */
  private static isOtherCallbackType(
    name: IComparedArm,
    value: IComparedArm,
    context: IAnalysisContext,
  ): boolean {
    return (
      name.type !== null &&
      value.type !== null &&
      ValidTypeAssignment.isOtherCallbackType(
        name.type,
        value.type,
        FunctionTypeFacts.isNominal(name.type, context),
      )
    );
  }
}

export default FunctionComparison;
