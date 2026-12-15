/** ADR-015: one call a framework's function makes of a name the program may define */
interface IFrameworkCall {
  /** The name called, as the C or C++ file spells it */
  readonly callee: string;
  /** How many arguments the call passes */
  readonly arguments: number;
  /**
   * True for a call that is a whole statement of the function's body, so
   * each way through the function makes it after every such call before it
   */
  readonly unconditional: boolean;
}

export default IFrameworkCall;
