import COMPILER_SEARCH_VARIABLES from "../../../types/COMPILER_SEARCH_VARIABLES";
import type ISearchList from "./types/ISearchList";

const QUOTED_START = '#include "..." search starts here:';
const ANGLED_START = "#include <...> search starts here:";
const END = "End of search list.";
/** A directory the compiler was told to search and does not find, said before the lists */
const NONEXISTENT = /^ignoring nonexistent directory "(.*)"$/;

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
   * What this process's environment has a compiler search besides the
   * directories its arguments name: each of `COMPILER_SEARCH_VARIABLES`, null
   * when it is not set. A run is another run under another of these, so they
   * are part of what a kept run is found by.
   */
  static searched(): (string | null)[] {
    return COMPILER_SEARCH_VARIABLES.map((name) => process.env[name] ?? null);
  }

  /**
   * Each directory, as printed, in order. The banners are read in English, as
   * a run in `environment` prints them.
   */
  static of(stderr: string): ISearchList {
    const quoted: string[] = [];
    const angled: string[] = [];
    const nonexistent: string[] = [];
    let into: string[] | null = null;
    for (const line of stderr.split("\n")) {
      const ignored = NONEXISTENT.exec(line.trim());
      if (ignored !== null) nonexistent.push(ignored[1]);
      else if (line.includes(QUOTED_START)) into = quoted;
      else if (line.includes(ANGLED_START)) into = angled;
      else if (line.includes(END)) break;
      else if (into !== null && line.trim()) into.push(line.trim());
    }
    return { quoted, angled, nonexistent };
  }
}

export default SearchList;
