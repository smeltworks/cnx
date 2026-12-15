import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

import MissingHeaderStandIns from "../MissingHeaderStandIns";

const made = join(sep, "made");
const root = join(made, "0");
const searched = MissingHeaderStandIns.searched(made, 0);

describe("MissingHeaderStandIns", () => {
  it("searches a directory inside a root of each name's own", () => {
    expect(searched.startsWith(root + sep)).toBe(true);
    expect(MissingHeaderStandIns.searched(made, 1)).toBe(
      join(made, "1", searched.slice(root.length + 1)),
    );
  });

  it("makes each directory a name passes through, inside its root", () => {
    expect(
      MissingHeaderStandIns.directoriesFor(made, 0, "a/../../x.h"),
    ).toEqual([searched, join(searched, "a"), searched, join(searched, "..")]);
    expect(MissingHeaderStandIns.fileFor(made, 0, "a/../../x.h")).toBe(
      join(searched, "..", "x.h"),
    );
  });

  it("reaches its root with as many levels as the searched directory is deep", () => {
    const name = `${"../".repeat(8)}x.h`;

    expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(true);
    expect(MissingHeaderStandIns.directoriesFor(made, 0, name).at(-1)).toBe(
      root,
    );
    expect(MissingHeaderStandIns.fileFor(made, 0, name)).toBe(
      join(root, "x.h"),
    );
  });

  it.each([
    ["climbs out of its root", `${"../".repeat(9)}x.h`],
    ["names the directory it is searched from", "."],
    ["ends with a separator", "Gone/"],
    ["ends by climbing", "a/.."],
    ["climbs back to the directory it is searched from", "../7"],
    ["lands on a directory it passes through", "a/../a"],
  ])("refuses a name that %s", (_, name) => {
    expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(false);
  });

  it.each([
    ["passes through a directory and back", "a/../b.h"],
    ["spells the directory it is in", "./x.h"],
    ["doubles a separator", "a//b.h"],
  ])("admits a name that %s", (_, name) => {
    expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(true);
  });

  it.skipIf(sep === "\\")(
    "counts a backslash as part of a name where it is not a separator",
    () => {
      // One directory, then sixteen levels up: past its root
      const oneDirectory = String.raw`a\b\c\d\e\f\g\h`;
      const name = `${oneDirectory}/${"../".repeat(16)}x.h`;

      expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(false);
    },
  );

  it.each([
    ["directoriesFor", MissingHeaderStandIns.directoriesFor],
    ["fileFor", MissingHeaderStandIns.fileFor],
  ])("%s refuses a name canStandIn rules out", (_, place) => {
    for (const name of [`${"../".repeat(9)}x/y.h`, "."]) {
      expect(() => place(made, 0, name)).toThrow(
        "Internal: canStandIn admits a name only where it lands on a file inside its root",
      );
    }
  });
});
