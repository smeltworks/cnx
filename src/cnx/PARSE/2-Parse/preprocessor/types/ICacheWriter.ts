/**
 * How `PreprocessCache` changes its files: 3.1 Write's, which the host passes
 * in (#1443), since 1.2 may not import a later pass.
 */
interface ICacheWriter {
  /** Write `content` to `path`, creating its directory */
  readonly file: (path: string, content: string) => void;
  /** Delete the file at `path` */
  readonly remove: (path: string) => void;
  /** Move the file at `from` to `to`, in place of any file there */
  readonly move: (from: string, to: string) => void;
}

export default ICacheWriter;
