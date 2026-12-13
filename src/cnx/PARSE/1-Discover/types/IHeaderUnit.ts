import type ISourceSite from "../../../types/ISourceSite";

/**
 * Issue #985: every C header the `.cnx` files include, as a translation unit
 * includes it, deduped in first-seen source order.
 */
interface IHeaderUnit {
  readonly directives: readonly string[];

  /**
   * #2745: the file each directive resolves to along the run's include search
   * path, as the unit's compile finds it, or null when only the compiler's
   * own search path can: keyed by the directive's text, as
   * `IFileIncludes.resolutions` is. A header the run writes is found whether
   * or not a file is there.
   */
  readonly resolutions: ReadonlyMap<string, string | null>;

  /** #1844: per directive, each file's first include that wrote it */
  readonly sites: ReadonlyMap<string, readonly ISourceSite[]>;

  /**
   * #1755: each `<...>` directive a `.cnx` file names that the walk found no
   * file for. Only the compiler's own search path finds it.
   */
  readonly unresolvedSystem: readonly string[];

  /**
   * #985: each header the walk reached that cnx generated, by absolute path.
   * A header read alone skips one for its marker (#1435); the unit read whole
   * opens it all the same, and what it declares is the `.cnx` files' own.
   */
  readonly generatedHeaders: readonly string[];

  /**
   * #985: whether the unit reaches a header only the compiler's own search
   * path holds: one of `unresolvedSystem`, or one a header includes that the
   * walk found nowhere. C inlines a header's includes (ADR-010), and no
   * header read alone settles what such a header declares, so 1.2 reads the
   * unit whole.
   */
  readonly searchesSystemPath: boolean;
}

export default IHeaderUnit;
