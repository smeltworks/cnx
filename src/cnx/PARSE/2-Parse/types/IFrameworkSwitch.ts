import type TFrameworkFlow from "./TFrameworkFlow";

/**
 * ADR-015: a switch, its condition run before it. Its body is entered at
 * each `case` mark in it, and past it when `matchesNoCase`: it has no
 * `default`.
 */
interface IFrameworkSwitch {
  readonly kind: "switch";
  readonly body: TFrameworkFlow;
  readonly matchesNoCase: boolean;
}

export default IFrameworkSwitch;
