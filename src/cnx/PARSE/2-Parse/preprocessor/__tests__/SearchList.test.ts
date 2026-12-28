import { afterEach, describe, expect, it, vi } from "vitest";

import SearchList from "../SearchList";

/** What gcc 13 prints with `-v -I gone -iquote near -I far`, shortened */
const PRINTED = [
  "Using built-in specs.",
  'ignoring nonexistent directory "/usr/local/include/x86_64-linux-gnu"',
  'ignoring nonexistent directory "gone"',
  '#include "..." search starts here:',
  " near",
  "#include <...> search starts here:",
  " far",
  " /usr/include",
  "End of search list.",
  'ignoring nonexistent directory "after the list"',
].join("\n");

describe("the search list a compiler prints", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("names where a quoted and an angled include look, in order", () => {
    const list = SearchList.of(PRINTED);

    expect(list.quoted).toEqual(["near"]);
    expect(list.angled).toEqual(["far", "/usr/include"]);
  });

  it("names the directories it was told to search that do not exist", () => {
    expect(SearchList.of(PRINTED).nonexistent).toEqual([
      "/usr/local/include/x86_64-linux-gnu",
      "gone",
    ]);
  });

  it("names none when every directory exists", () => {
    expect(SearchList.of("End of search list.\n").nonexistent).toEqual([]);
  });

  it("says where the environment has a compiler search, null for a variable not set", () => {
    vi.stubEnv("CPATH", "/sdk/include");
    vi.stubEnv("C_INCLUDE_PATH", "");
    vi.stubEnv("CPLUS_INCLUDE_PATH", undefined);

    expect(SearchList.searched()).toEqual(["/sdk/include", "", null]);
  });
});
