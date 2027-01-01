import type IFunctionForwarding from "../../../types/IFunctionForwarding";

/**
 * ADR-029: a forwarding function that more than one C of the run names
 * (`ForwardingHomes`)
 */
interface IForwardingHome {
  readonly forwarding: IFunctionForwarding;
  /**
   * The source files whose C names it, in the order the run reaches them.
   * The first is its home: the one whose C defines it.
   */
  readonly namedIn: ReadonlyArray<string>;
}

export default IForwardingHome;
