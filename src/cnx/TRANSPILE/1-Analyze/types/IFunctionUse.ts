/**
 * ADR-015: the use of a function that leads to a read in it -- a call, or a
 * handover, which names the function as a value. A function handed over
 * starts with what is defined where it is named.
 */
interface IFunctionUse {
  /** The function, as the use names it */
  readonly name: string;
  /** True for a handover, false for a call */
  readonly handover: boolean;
}

export default IFunctionUse;
