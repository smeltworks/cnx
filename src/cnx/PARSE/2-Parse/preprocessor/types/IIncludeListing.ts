import type IPreprocessCacheEntry from "./IPreprocessCacheEntry";

/**
 * What a `-M -MG` run of the preprocessor found: the files it read, and the
 * includes it found nowhere, as their directives spell them
 */
interface IIncludeListing {
  /** The listing run's own outcome; its stdout is the dependency list */
  readonly outcome: Omit<IPreprocessCacheEntry, "deps" | "absent">;
  /** Each file read, absolute, apart from any empty stand-in */
  readonly read: readonly string[];
  /** Each include found nowhere, as its directive spells it */
  readonly missing: readonly string[];
}

export default IIncludeListing;
