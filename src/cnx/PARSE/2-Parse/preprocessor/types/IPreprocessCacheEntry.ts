import type ICachedRun from "./ICachedRun";

/**
 * #1844: one preprocessor run, as `PreprocessCache` keeps it -- what the
 * compiler printed, and every file it read, each with the mtime it had then.
 */
interface IPreprocessCacheEntry extends ICachedRun {
  readonly stdout: string;
  readonly stderr: string;
  /** Why the run failed, or null when it succeeded */
  readonly error: string | null;
}

export default IPreprocessCacheEntry;
