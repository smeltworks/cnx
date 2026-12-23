import type IFrameworkUncreditedCall from "../../../PARSE/2-Parse/types/IFrameworkUncreditedCall";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";

/**
 * ADR-015: a call a framework's function makes by the name of one of the
 * program's functions that does not count as a call of it, and why: as the
 * framework's reading says, or the program's function is private to its
 * file (`private`), or the call passes another number of arguments than it
 * takes (`arity`)
 */
interface IUncreditedCall {
  readonly callee: IFunctionSymbol;
  readonly why: IFrameworkUncreditedCall["why"] | "private" | "arity";
  /** The file, as the build names it, whose use of the name is why */
  readonly file: string;
  /** How many arguments the call passes */
  readonly arguments: number;
}

export default IUncreditedCall;
