import type TValueSite from "./TValueSite";

/**
 * Where an evaluation's type comes from (ADR-024, order of operations,
 * #1754): the site its value lands in; the place two sides meet, a
 * comparison; or no place at all -- an index, a condition, a dimension --
 * where it stands alone. A cast passes its site through to its operand.
 */
type TEvaluationOrigin =
  | { readonly kind: "destination"; readonly site: TValueSite }
  | { readonly kind: "meeting" }
  | { readonly kind: "standalone" };

export default TEvaluationOrigin;
