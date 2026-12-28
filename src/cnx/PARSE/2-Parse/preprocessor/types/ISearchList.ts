/** Where a compiler looks for a header, as `-v` prints it */
interface ISearchList {
  /** Where `#include "..."` looks, after the including file's own directory */
  readonly quoted: readonly string[];
  /** Where `#include <...>` looks, and `#include "..."` after `quoted` */
  readonly angled: readonly string[];
  /**
   * The directories it was told to look in that do not exist, as named: it
   * leaves them out of the two lists, and looks in one once it exists
   */
  readonly nonexistent: readonly string[];
}

export default ISearchList;
