/**
 * ADR-015: the use of a function that leads to a read in it -- a call, or a
 * handover, which names the function as a value or creates a variable that
 * holds it. A function handed over starts with what is defined there.
 */
interface IFunctionUse {
  /** The function, as the use names it */
  readonly name: string;
  /** True for a handover, false for a call */
  readonly handover: boolean;
  /**
   * ADR-029: the variable created holding the function, for a handover by
   * its default; null for any other use
   */
  readonly holder: string | null;
  /** A handover at file scope, before `main` runs, where only initializers have written anything */
  readonly beforeMain: boolean;
}

export default IFunctionUse;
