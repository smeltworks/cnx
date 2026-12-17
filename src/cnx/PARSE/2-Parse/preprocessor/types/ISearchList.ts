/** Where a compiler looks for a header, as `-v` prints it */
interface ISearchList {
  /** Where `#include "..."` looks, after the including file's own directory */
  readonly quoted: readonly string[];
  /** Where `#include <...>` looks, and `#include "..."` after `quoted` */
  readonly angled: readonly string[];
}

export default ISearchList;
