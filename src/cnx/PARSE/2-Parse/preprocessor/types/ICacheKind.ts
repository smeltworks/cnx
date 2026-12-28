import type ICachedRun from "./ICachedRun";

/** What one `PreprocessCache` keeps: where, and the shape of an entry */
interface ICacheKind<E extends ICachedRun> {
  /** The entries are the files of `.cnx/cache/<name>/` */
  readonly name: string;
  /** True when an entry read back, its run's facts already checked, has the rest of `E`'s shape */
  holds(entry: ICachedRun): entry is E;
}

export default ICacheKind;
