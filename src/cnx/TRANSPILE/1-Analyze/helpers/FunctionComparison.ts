import OperandTyper from "../../../utils/OperandTyper";
import ValidTypeAssignment from "../../../utils/ValidTypeAssignment";
import type IFunctionForwarding from "../../../types/IFunctionForwarding";
import type TExpression from "../../../types/syntax/TExpression";
import type IAnalysisContext from "../types/IAnalysisContext";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";
import type IComparedArm from "../types/IComparedArm";
import type IFunctionComparison from "../types/IFunctionComparison";
import type IPickedOverload from "../types/IPickedOverload";
import CallbackConversion from "./CallbackConversion";
import FunctionTypeFacts from "./FunctionTypeFacts";
import NumberPointerConversion from "./NumberPointerConversion";

const NOTHING: IFunctionComparison = { forwarded: [], picked: [], errors: [] };

/** What one arm beside the holder comes to */
interface IJudgedArm {
  readonly forwarding: IFunctionForwarding | null;
  readonly pickedAs: string | null;
  readonly error: IBaseAnalysisError | null;
}

/** An arm that is written as it is, and is not rejected */
const AS_IT_IS: IJudgedArm = { forwarding: null, pickedAs: null, error: null };

/**
 * ADR-029: what a comparison (`=`, `!=`) holds its operands to where one is
 * a function or a value of a function type. Every arm of both operands is
 * compared in C as one type -- a ternary's arms and a parenthesized value
 * are compared where the operand is -- so each is judged against one of
 * them, the holder: the first arm that is a value of a function type, or
 * where every arm names a function, the first that names one function.
 *
 * - E0879: an arm of another function type than the holder's, by the
 *   judgment a landing gets (`FunctionTypeFacts.matchOf`). C would compare
 *   two pointer types, which C++ rejects and C only warns of.
 * - The function cnx wrote: an arm that names a function of the holder's
 *   type under another C spelling of a number is compared as the function
 *   the holder was given (`FunctionForwarding`).
 * - E0978: an arm that is a number. `C_NULL` is ADR-046's null check and no
 *   number, and is not judged here.
 * - The cast that picks: a name a C++ run's overloads share is one function
 *   only by a type, and C++ takes none from the other operand ([over.over]),
 *   so the name is cast to the holder's type. E0978 where no arm has one C
 *   function type 2.1 reads: nothing picks the function.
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
    const picked: IPickedOverload[] = [];
    const errors: IBaseAnalysisError[] = [];
    const rejected = new Set<IComparedArm>();
    for (const arm of arms) {
      // The holder is what the others are judged against
      if (arm === holder) continue;
      const { forwarding, pickedAs, error } = FunctionComparison.judgeArm(
        arm,
        holder,
        context,
      );
      if (forwarding !== null) forwarded.push([arm.leaf, forwarding]);
      if (pickedAs !== null) {
        picked.push({
          leaf: arm.leaf,
          castTo: pickedAs,
          pickedBy: CallbackConversion.comparedSite(holder, context),
        });
      }
      if (error !== null) {
        errors.push(error);
        rejected.add(arm);
      }
    }
    // A holder overloads share is picked by nothing. Where no arm beside it
    // is rejected for what it is, the holder is the mistake
    if (FunctionTypeFacts.isOverloadSet(holder.types) && errors.length === 0) {
      const [beside] = arms.filter((arm) => arm !== holder);
      errors.push(CallbackConversion.comparedUnpicked(holder, beside));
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
    return { forwarded, picked, errors };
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
   * name can be written as another function and a value cannot, and a name
   * of one function before a name a C++ run's overloads share, since one
   * function's type picks among those and theirs picks nothing; null where
   * no arm is a function, which is no comparison of this rule's
   */
  private static holderOf(
    arms: ReadonlyArray<IComparedArm>,
  ): IComparedArm | null {
    const functions = arms.filter((arm) => arm.types.length > 0);
    const ofOneType = functions.filter(
      (arm) => !FunctionTypeFacts.isOverloadSet(arm.types),
    );
    return (
      ofOneType.find((arm) => !arm.isName) ??
      ofOneType[0] ??
      functions[0] ??
      null
    );
  }

  /** One arm beside the holder: a number is E0978 beside any */
  private static judgeArm(
    arm: IComparedArm,
    holder: IComparedArm,
    context: IAnalysisContext,
  ): IJudgedArm {
    if (arm.types.length === 0) {
      const error = FunctionComparison.isNumber(arm, context)
        ? CallbackConversion.comparedValue(arm, holder, context)
        : null;
      return { ...AS_IT_IS, error };
    }
    const unpicked = (): IJudgedArm => ({
      ...AS_IT_IS,
      error: CallbackConversion.comparedUnpicked(arm, holder),
    });
    // Where every arm is a name overloads share, the holder is one too
    if (FunctionTypeFacts.isOverloadSet(holder.types)) return unpicked();
    const [place] = holder.types;
    const { signature, forwarding } = FunctionTypeFacts.matchOf(
      arm.types,
      place,
      context,
    );
    if (signature === "mismatch") {
      const error = CallbackConversion.comparedWithOther(arm, holder, context);
      return { ...AS_IT_IS, error };
    }
    const pick = FunctionTypeFacts.pickOf(arm.types, place);
    if (pick.kind === "asItIs") return { ...AS_IT_IS, forwarding };
    return pick.kind === "cast"
      ? { ...AS_IT_IS, pickedAs: pick.to }
      : unpicked();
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
