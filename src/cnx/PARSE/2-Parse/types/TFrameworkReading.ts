import type IFrameworkCalls from "./IFrameworkCalls";
import type ICompileSource from "../../1-Discover/types/ICompileSource";

/**
 * ADR-015: what the files the build compiles call of the program's
 * functions; or the first file, in the compile database's order, that
 * cannot be read as the build compiles it, and why, which stops the run
 * (ADR-010, E0975)
 */
type TFrameworkReading =
  | { readonly kind: "read"; readonly calls: IFrameworkCalls }
  | {
      readonly kind: "unread";
      readonly source: ICompileSource;
      readonly why: string;
    };

export default TFrameworkReading;
