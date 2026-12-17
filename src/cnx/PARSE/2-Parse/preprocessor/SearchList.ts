import type ISearchList from "./types/ISearchList";

const QUOTED_START = '#include "..." search starts here:';
const ANGLED_START = "#include <...> search starts here:";
const END = "End of search list.";

/** The search list a compiler run with `-v` prints, read from its standard error */
class SearchList {
  /**
   * Each directory, as printed, in order. The banners are read in English,
   * so the run sets `LC_ALL=C`.
   */
  static of(stderr: string): ISearchList {
    const quoted: string[] = [];
    const angled: string[] = [];
    let into: string[] | null = null;
    for (const line of stderr.split("\n")) {
      if (line.includes(QUOTED_START)) into = quoted;
      else if (line.includes(ANGLED_START)) into = angled;
      else if (line.includes(END)) break;
      else if (into !== null && line.trim()) into.push(line.trim());
    }
    return { quoted, angled };
  }
}

export default SearchList;
