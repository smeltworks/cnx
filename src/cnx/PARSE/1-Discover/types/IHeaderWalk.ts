import type IDiscoveredFile from "./IDiscoveredFile";
import type IHeaderDirectives from "./IHeaderDirectives";

/**
 * What the walk from a run's headers found: every header it reached, in
 * dependency order, and what it learned of each
 */
interface IHeaderWalk {
  /** Every header it reached, roots and nested, in dependency order */
  headers: IDiscoveredFile[];
  /** The search path each header was resolved along: the -I list its preprocessing uses */
  searchPaths: ReadonlyMap<string, readonly string[]>;
  /** #1844: per header, the headers it includes, as the walk resolved them */
  edges: ReadonlyMap<string, readonly string[]>;
  /**
   * #985: each header the walk reached that cnx generated, by absolute
   * path. The walk does not read one (#1435): what it declares is the
   * `.cnx` files' own.
   */
  generated: readonly string[];
  /**
   * #985: whether a header includes one the walk found nowhere. C inlines
   * it all the same (ADR-010), from a directory only the toolchain's own
   * search path holds, and no header read alone settles what it declares.
   */
  includesUnresolved: boolean;
  /** #2745: each header's text, as the walk read it, by path */
  texts: ReadonlyMap<string, string>;
  /** #2745: each header's directives, and its includes of named files */
  directives: ReadonlyMap<string, IHeaderDirectives>;
  /**
   * #2745: each header with an include of one the run writes, by path: of
   * a named file, or of one a macro may name
   */
  includingWritten: ReadonlySet<string>;
  warnings: string[];
}

export default IHeaderWalk;
