import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IFrameworkCall from "../../../PARSE/2-Parse/types/IFrameworkCall";
import type TFrameworkFlow from "../../../PARSE/2-Parse/types/TFrameworkFlow";

/**
 * ADR-015: the ways through a framework's function, and the function of
 * the program each call on them makes. A call `callees` does not name
 * calls none of the program's functions.
 */
interface IFrameworkBody {
  /** The framework's function, and the file the build compiles it in */
  readonly name: string;
  readonly file: string;
  readonly flow: TFrameworkFlow;
  readonly callees: ReadonlyMap<IFrameworkCall, IFunctionSymbol>;
}

export default IFrameworkBody;
