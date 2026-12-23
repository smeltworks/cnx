import type IArgumentPassing from "./IArgumentPassing";
import type IHeldCPointer from "../../../types/IHeldCPointer";

/** What 2.2 knows of one argument to a C or C++ function (#1991) */
interface ICArgumentFacts {
  /** The parameter it binds to, when the callee declares one */
  readonly param: IArgumentPassing["param"];
  /** #2117: an argument a scanf-family call's literal format fills (`ScanfFormat`) */
  readonly filledByFormat: boolean;
  /** #937: a callback-promoted parameter of the function it is written in */
  readonly promotedHandle: boolean;
  /** Its type, or null when nothing names one */
  readonly argType: string | null;
  /**
   * How C spells its type (`CPointerParameter.valueType`): what 2.1's E0895
   * and E0970 compare with the pointee, a header's `size_t` included. Null
   * when it has no one type.
   */
  readonly argCType: string | null;
  /** A whole array, which C decays to a pointer to its first element */
  readonly isArray: boolean;
  /**
   * The pointer C holds it as, as 2.1 decided it once (#2776 review): a
   * handle, a variable C holds through a pointer, a value of a C function
   * type, or one its C type spells as a pointer. Null for any other value.
   */
  readonly held: IHeldCPointer | null;
}

export default ICArgumentFacts;
