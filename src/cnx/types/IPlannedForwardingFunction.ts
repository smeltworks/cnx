import type IFunctionForwarding from "./IFunctionForwarding";

/**
 * ADR-029: a function cnx writes in the type a place takes, as 2.2 planned
 * it: what 2.1 decided of it (`IFunctionForwarding`), in the C that defines
 * it. One name has one body, and one definition in the program, so that it
 * has one address: a place that holds it is compared with it.
 */
interface IPlannedForwardingFunction extends IFunctionForwarding {
  /**
   * The source file whose C defines it. For a function one C names, that C:
   * the one that holds the value it stands for, which is the home of the
   * value's scope where the run writes that scope from several files
   * (ADR-016, #2275), and the value's own file otherwise. For one several
   * name, its home (`ForwardingHomes`).
   */
  readonly definedIn: string;
  /**
   * Whether more than one C of the run names it. It then has external
   * linkage, and the header of the file that defines it declares it; one a
   * single C names is `static` there and declared above each definition
   * that names it.
   */
  readonly isShared: boolean;
}

export default IPlannedForwardingFunction;
