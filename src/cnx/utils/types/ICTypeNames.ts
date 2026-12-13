import type IProgram from "../../types/IProgram";
import type IForeignSymbolLookup from "../../types/IForeignSymbolLookup";

/**
 * What a C type name denotes, as the run sees it: a typedef a header
 * declares, followed to the type it names, or the type the compiler's
 * predefined macros give a `<stdint.h>`-family name (#1619), which a header's
 * own typedef of it need not spell. 2.1's analysis context is one, and so is
 * 2.2's typing context.
 */
interface ICTypeNames {
  readonly symbolTable: IForeignSymbolLookup;
  readonly program: Pick<IProgram, "headerIntegerType">;
}

export default ICTypeNames;
