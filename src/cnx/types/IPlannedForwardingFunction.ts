import type IFunctionForwarding from "./IFunctionForwarding";

/**
 * ADR-029: a function cnx writes in the type a place takes, as 2.2 planned
 * it: what 2.1 decided of it (`IFunctionForwarding`), under the name the C
 * holds it by, in the C that defines it. One name has one body, so a C that
 * holds several files' declarations defines it once.
 */
interface IPlannedForwardingFunction extends IFunctionForwarding {
  /** Its C name (`ReservedCnxName.forwardingFunction`) */
  readonly name: string;
  /**
   * The source file whose C defines it: the one that holds the value it
   * stands for, which is the home of the value's scope where the run writes
   * that scope from several files (ADR-016, #2275), and the value's own file
   * otherwise. It is `static`, so each C that names it defines it.
   */
  readonly definedIn: string;
}

export default IPlannedForwardingFunction;
