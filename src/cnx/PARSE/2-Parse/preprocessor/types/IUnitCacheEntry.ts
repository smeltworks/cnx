import type ICachedRun from "./ICachedRun";
import type IFrameworkCalls from "../../types/IFrameworkCalls";

/** ADR-015: what one file the build compiles calls, as the cache keeps it */
interface IUnitCacheEntry extends ICachedRun {
  readonly calls: IFrameworkCalls;
}

export default IUnitCacheEntry;
