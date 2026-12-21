import type TSymbol from "./symbols/TSymbol";

/**
 * A place that is a C pointer (ADR-046): a handle, a header's pointer
 * variable, or a C function's pointer parameter, as a message names it
 * (#1498)
 */
interface ICPointerPlace {
  /** The pointer as a message names it: "Dev handle", "Dev*" */
  readonly text: string;
  /** How a message says a value lands there: "written where a Dev handle goes" */
  readonly landsAs: string;
  /** Where C declares it: the handle's type, the header variable, the callee */
  readonly declared: string;
  /** The kind of symbol `declared` names, where a name alone is ambiguous */
  readonly declaredKind: TSymbol["kind"] | null;
}

export default ICPointerPlace;
