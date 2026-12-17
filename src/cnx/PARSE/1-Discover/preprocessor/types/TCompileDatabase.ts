import type ICompileCommandsResult from "./ICompileCommandsResult";

/**
 * ADR-010: what a run's compile database is: absent, one that cannot be
 * used (E0973, at the line and column where it goes wrong, and what is
 * wrong there), or what it says of the build
 */
type TCompileDatabase =
  | { readonly kind: "absent" }
  | {
      readonly kind: "unusable";
      readonly line: number;
      readonly column: number;
      readonly what: string;
    }
  | { readonly kind: "read"; readonly result: ICompileCommandsResult };

export default TCompileDatabase;
