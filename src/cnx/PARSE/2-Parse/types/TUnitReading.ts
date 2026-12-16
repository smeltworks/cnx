import type IFrameworkCalls from "./IFrameworkCalls";

/**
 * ADR-015: what one file the build compiles calls, as its run read it; or,
 * for a file that cannot be read as the build compiles it, why (ADR-010,
 * E0975)
 */
type TUnitReading =
  | { readonly kind: "read"; readonly calls: IFrameworkCalls }
  | { readonly kind: "unread"; readonly why: string };

export default TUnitReading;
