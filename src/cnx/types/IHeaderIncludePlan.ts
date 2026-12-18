/**
 * A header's includes, decided by 2.2 with what the header declares (#424,
 * #1517), and printed by 2.3.
 */
interface IHeaderIncludePlan {
  /**
   * Whether the header carries the source's C includes: it names a macro or
   * a type that only they can declare (#424)
   */
  readonly cHeadersIncluded: boolean;
  /** The `#include` lines the header carries from the source, in source order */
  readonly userIncludes: readonly string[];
  /**
   * The system headers the header's declarations need, less those
   * `userIncludes` already writes (#2188)
   */
  readonly systemIncludes: readonly string[];
}

export default IHeaderIncludePlan;
