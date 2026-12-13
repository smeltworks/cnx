import type IDirectiveLine from "../../../types/IDirectiveLine";
import type IHeaderIncludeSite from "./IHeaderIncludeSite";

/** #2745: a header's directives, and its includes of named files, as 1.1 read them */
interface IHeaderDirectives {
  readonly directives: readonly IDirectiveLine[];
  readonly includes: readonly IHeaderIncludeSite[];
}

export default IHeaderDirectives;
