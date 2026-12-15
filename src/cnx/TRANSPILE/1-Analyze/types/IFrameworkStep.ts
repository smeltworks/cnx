import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";

/** ADR-015: one call a framework's function makes of one of the program's functions */
interface IFrameworkStep {
  readonly callee: IFunctionSymbol;
  /** True when each way through the caller makes it after the steps before it */
  readonly unconditional: boolean;
}

export default IFrameworkStep;
