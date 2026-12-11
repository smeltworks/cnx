import type TConstResult from "./TConstResult";

/**
 * ADR-044: one bound of a bounded `clamp` or `wrap`, as 1.4 settles it. Its
 * value as decimal digits -- a u64 bound is past what a `number` holds
 * exactly, and a `bigint` is not JSON (#1298) -- or why it has none, which
 * 2.1 reports (E0955).
 */
type TSettledBound =
  | { readonly kind: "value"; readonly digits: string }
  | Exclude<TConstResult, { readonly kind: "value" | "float" }>;

export default TSettledBound;
