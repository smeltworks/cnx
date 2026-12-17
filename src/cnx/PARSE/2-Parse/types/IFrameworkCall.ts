/** ADR-015: a call a framework's function makes of a name the program may define */
interface IFrameworkCall {
  readonly kind: "call";
  /** The name called, as the C or C++ file spells it */
  readonly callee: string;
  /** How many arguments the call passes */
  readonly arguments: number;
}

export default IFrameworkCall;
