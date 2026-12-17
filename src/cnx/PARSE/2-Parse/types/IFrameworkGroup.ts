import type TFrameworkFlow from "./TFrameworkFlow";

/**
 * ADR-015: flows that run together. A `sequence` runs its parts in order, an
 * `unordered` group runs each of them once, in an order the language leaves
 * open, and a `choice` runs one of them.
 */
interface IFrameworkGroup {
  readonly kind: "sequence" | "unordered" | "choice";
  readonly parts: readonly TFrameworkFlow[];
}

export default IFrameworkGroup;
