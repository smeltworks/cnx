import type TExpression from "../../../types/syntax/TExpression";
import type IUnnamedPlaceHolder from "./IUnnamedPlaceHolder";

/**
 * 2.2's decision for an assignment whose target's type C cannot spell
 * (#2602): a member a header declares with an unnamed struct or union type,
 * an element of one, or an array of them. C has no way to name that type for
 * a cast, a temporary or a pointer, so the value is written through the
 * holder, whose type it can name; C++ names it from the target itself.
 */
interface IPlannedUnnamedPlace {
  /** The holder, or null when no place enclosing the target is named */
  readonly holder: IUnnamedPlaceHolder | null;
  /** The assignment's target */
  readonly target: TExpression;
  /**
   * How many of the target's operations reach its last member, or its root
   * when it names none: the place C++'s `decltype` reads as declared, where
   * an element would read as a reference
   */
  readonly declaredOps: number;
  /** The element steps after that place, each one array of its type deeper */
  readonly elementSteps: number;
}

export default IPlannedUnnamedPlace;
