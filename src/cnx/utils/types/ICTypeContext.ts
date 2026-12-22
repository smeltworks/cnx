import type IProgram from "../../types/IProgram";
import type ICTypeNames from "./ICTypeNames";
import type IDeclaredTypeSets from "./IDeclaredTypeSets";

/**
 * What a C type's identity is read from (#2774): the type names a header
 * declares and the compiler's macros give (`ICTypeNames`), and which other
 * names the run knows, so a name it does not is "unknown", never a
 * mismatch. 2.1's analysis context is one, and so is 2.2's typing context.
 */
interface ICTypeContext extends ICTypeNames {
  readonly program: Pick<
    IProgram,
    "headerIntegerType" | "knownEnums" | "symbolByCName" | "cppMode"
  >;
  /** The cnx types this file can see, which a header type may name */
  readonly symbols: IDeclaredTypeSets | null;
}

export default ICTypeContext;
