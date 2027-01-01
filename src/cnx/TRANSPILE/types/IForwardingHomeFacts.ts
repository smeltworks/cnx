import type IFunctionForwarding from "../../types/IFunctionForwarding";

/**
 * What 2.2 reads to plan a file's forwarding functions that another C of the
 * run names too (ADR-029, `ForwardingHomes`): where each is defined, and what
 * this file's header and C hold for them.
 */
interface IForwardingHomeFacts {
  /**
   * By C name: the source file whose C defines each forwarding function that
   * more than one C of the run names. One that a single C names is not here:
   * it is `static` in that C.
   */
  readonly homes: ReadonlyMap<string, string>;
  /**
   * The ones this file's C defines, by name: its header declares each, since
   * the definition has external linkage
   */
  readonly declared: ReadonlyArray<IFunctionForwarding>;
  /**
   * The `#include` of the header of each other home whose function this
   * file's C names, as this file's C writes it. A home the file includes
   * itself already names its header.
   */
  readonly homeHeaders: ReadonlyArray<string>;
}

export default IForwardingHomeFacts;
