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
   * A cnx function named as a value, which 2.2 writes in the shape of a C
   * typedef it is wired to (#895): its C type is not the one its declaration
   * spells, except its result and each `cstring` it takes (ADR-046), so those
   * alone are compared with a C function pointer's (#2549)
   */
  readonly shapedByCTypedef: boolean;
}

export default IFunctionTypeFacts;
