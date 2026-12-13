import type IAnchorFacts from "../../PARSE/1-Discover/types/IAnchorFacts";
import type IFileIncludes from "../../PARSE/1-Discover/types/IFileIncludes";
import type IHeaderIncludePlan from "../../types/IHeaderIncludePlan";
import type IPublicInterfacePlan from "../../types/IPublicInterfacePlan";

/**
 * What a file's header is captured from, carried to 2.3 in the plan (#1991):
 * 1.1's facts, and 2.2's answer to what the header holds.
 */
interface IHeaderSetup {
  readonly anchor: IAnchorFacts;
  readonly includes: ReadonlyMap<string, IFileIncludes>;
  readonly ownIncludes: IFileIncludes;
  /**
   * Whether the file writes a header and what it declares, decided once by
   * `PlanOptions.of` (#1515). The `.c`'s self-include reads it too.
   */
  readonly publicInterface: IPublicInterfacePlan;
  /** The header's includes, decided by `PlanOptions.of` with what it declares */
  readonly headerIncludes: IHeaderIncludePlan;
}

export default IHeaderSetup;
