import type IFrameworkCall from "../../../PARSE/2-Parse/types/IFrameworkCall";

/** ADR-015: what a walk of a framework's function needs of the states it carries */
interface IFrameworkFlowHost<S> {
  /** The state after `call` runs from `state`; each of its needs `state` leaves undefined is reported */
  call(call: IFrameworkCall, state: S): S;
  /** The state where ways that end in `states` meet */
  join(states: readonly S[]): S;
  same(a: S, b: S): boolean;
}

export default IFrameworkFlowHost;
