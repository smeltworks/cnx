import type ICallbackWiring from "../../../types/ICallbackWiring";

/**
 * The callbacks of a program (ADR-029, ADR-071), from one pass over the uses
 * 1.3 recorded: each use is bound once, and both facts read that answer.
 */
interface IProgramCallbacks {
  /**
   * A function's C name to the C callback typedef it is used as, and how that
   * takes each of its parameters
   */
  readonly wirings: ReadonlyMap<string, ICallbackWiring>;
  /**
   * The C name of every cnx function used as a callback at all: named as a
   * type, or placed as a value by an initializer, an argument or an assignment
   */
  readonly used: ReadonlySet<string>;
}

export default IProgramCallbacks;
