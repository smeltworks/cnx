import type ISearchList from "./types/ISearchList";

const QUOTED_START = '#include "..." search starts here:';
const ANGLED_START = "#include <...> search starts here:";
const END = "End of search list.";

/** The search list a compiler run with `-v` prints, read from its standard error */
class SearchList {
  /**
   * The environment of a run whose standard error is read. gcc translates its
   * banners, and `LC_ALL=C` keeps them in English. Made for each run, from what
   * this process's environment is then.
   */
  static environment(): NodeJS.ProcessEnv {
    return { ...process.env, LC_ALL: "C" };
  }

  /**
   * Each directory, as printed, in order. The banners are read in English, as
   * a run in `environment` prints them.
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
