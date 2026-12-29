import type IRenderedFileSource from "./IRenderedFileSource";

/** The C of every file in the run, by source path, as `SourceRenderer` wrote it */
interface ISourceRenderResult {
  /** Source path -> the file's finished C and what it costs */
  readonly sourcesBySourcePath: ReadonlyMap<string, IRenderedFileSource>;
  /**
   * Source path -> what was thrown while that file's text was written. Kept
   * apart from a thrown exception so one file's failure does not stop
   * another's, as `HeaderRenderer` keeps a header's (#1323).
   */
  readonly errorsBySourcePath: ReadonlyMap<string, unknown>;
}

export default ISourceRenderResult;
