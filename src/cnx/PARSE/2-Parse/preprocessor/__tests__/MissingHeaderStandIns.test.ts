import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

import MissingHeaderStandIns from "../MissingHeaderStandIns";

const made = join(sep, "made");
const searched = MissingHeaderStandIns.searched(made);

describe("MissingHeaderStandIns", () => {
  it("makes each directory a name passes through, inside the one made", () => {
    expect(MissingHeaderStandIns.directoriesFor(made, "a/../../x.h")).toEqual([
      searched,
      join(searched, "a"),
      join(searched, "a", ".."),
      join(searched, ".."),
    ]);
    expect(MissingHeaderStandIns.fileFor(made, "a/../../x.h")).toBe(
      join(searched, "..", "x.h"),
    );
  });

  it("reaches the directory made with as many levels as it is deep", () => {
    const name = `${"../".repeat(8)}x.h`;

    expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(true);
    expect(MissingHeaderStandIns.directoriesFor(made, name).at(-1)).toBe(made);
    expect(MissingHeaderStandIns.fileFor(made, name)).toBe(join(made, "x.h"));
  });

  it.skipIf(sep === "\\")(
    "counts a backslash as part of a name where it is not a separator",
    () => {
      // One directory, then sixteen levels up: past the directory made
      const oneDirectory = String.raw`a\b\c\d\e\f\g\h`;
      const name = `${oneDirectory}/${"../".repeat(16)}x.h`;

      expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(false);
    },
  );

  it.each([
    ["directoriesFor", MissingHeaderStandIns.directoriesFor],
    ["fileFor", MissingHeaderStandIns.fileFor],
  ])(
    "%s refuses a path outside the directory made, which canStandIn rules out",
    (_, place) => {
      expect(() => place(made, `${"../".repeat(9)}x/y.h`)).toThrow(
        "Internal: a name read as an empty file is written inside the directory made for it",
      );
    },
  );
});
