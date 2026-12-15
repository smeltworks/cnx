import type TRunTarget from "./TRunTarget";

/**
 * ADR-049: the arm of `TRunTarget` that settled.
 *
 * A reader past 1.4 Resolve asks what the run's target _is_ -- which compiler
 * reads its headers, which widths a header type has -- and has nothing to do
 * with the ways it could have failed to settle. Naming the arm says that once
 * instead of spelling `TRunTarget & { kind: "resolved" }` wherever a narrowed
 * target is passed on.
 */
type TResolvedTarget = Extract<TRunTarget, { readonly kind: "resolved" }>;

export default TResolvedTarget;
