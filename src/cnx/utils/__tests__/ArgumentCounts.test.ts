import { describe, expect, it } from "vitest";

import ArgumentCounts from "../ArgumentCounts";

describe("ArgumentCounts", () => {
  it.each([
    [0, "0 arguments"],
    [1, "1 argument"],
    [2, "2 arguments"],
  ])("%i in words", (count, words) => {
    expect(ArgumentCounts.inWords(count)).toBe(words);
  });

  it.each([
    [[{ least: 0, most: 0 }], "0 arguments"],
    [[{ least: 1, most: 1 }], "1 argument"],
    [[{ least: 1, most: 3 }], "1 to 3 arguments"],
    [[{ least: 0, most: 1 }], "0 to 1 argument"],
    [[{ least: 1, most: null }], "at least 1 argument"],
    [
      [
        { least: 1, most: 1 },
        { least: 3, most: 3 },
      ],
      "1 argument or 3 arguments",
    ],
    [
      [
        { least: 2, most: 2 },
        { least: 2, most: 2 },
      ],
      "2 arguments",
    ],
  ])("what %o takes, in words", (ranges, words) => {
    expect(ArgumentCounts.taken(ranges)).toBe(words);
  });
});
