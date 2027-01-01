import type IFunctionSymbol from "./symbols/IFunctionSymbol";
import type IFunctionPointerSpelling from "../utils/types/IFunctionPointerSpelling";

/**
 * A function's type as E0879 compares a function with the place it lands in
 * (ADR-029, ADR-040): the cnx callback type it is of, and the C function type
 * it is (#1498)
 */
interface IFunctionTypeFacts {
  /**
   * The cnx callback type it is a value or a place of, ADR-040's `ISR`
   * included; null for a C function and a C function pointer
   */
  readonly callbackType: IFunctionSymbol | null;
  /**
   * The C function type it is, `R (P)`: a cnx callback type's as its `_fp`
   * typedef spells it, a C function's or a C function pointer's as its
   * header does. Null where 2.1 reads none: a C type it cannot follow, and a
   * C function whose parameter list its header's parser could not read
   */
  readonly cType: IFunctionPointerSpelling | null;
  /**
   * The C name the one function a value names is called by, a cnx function's
   * or a header's: a function cnx writes in its place's type can call it
   * (`IFunctionForwarding`). Null for a place, for a value of a function
   * type, which names no function, and for a name a C++ run's overloads
   * share, where the place's type picks the function ([over.over]).
   */
  readonly calledAs: string | null;
  /**
   * A wired function parameter whose `mut` a C typedef contradicts: its
   * E0879 wording and declaration site belong to CallbackAssignmentAnalyzer
   * (ADR-071), so the generic signature comparison leaves it to that check
   * (#2886).
   */
  readonly defersToMutRule?: boolean;
}

export default IFunctionTypeFacts;
