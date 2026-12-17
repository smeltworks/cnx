import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

import MissingHeaderStandIns from "../MissingHeaderStandIns";

const made = join(sep, "made");

/** Where the only name placed, in the first round, is read */
const placedAlone = (name: string) =>
  MissingHeaderStandIns.placed(made, 0, [name])[0];

describe("MissingHeaderStandIns", () => {
  it("places each name in a root of its own, inside the round's directory", () => {
    const placed = MissingHeaderStandIns.placed(made, 2, ["Gone", "Gone/x.h"]);

    expect(placed.map((standIn) => standIn.searched)).toEqual([
      join(made, "2", "0"),
      join(made, "2", "1"),
    ]);
    expect(placed.map((standIn) => standIn.file)).toEqual([
      join(made, "2", "0", "Gone"),
      join(made, "2", "1", "Gone", "x.h"),
    ]);
  });

  it("makes each directory a name passes through, inside its root", () => {
    const standIn = placedAlone("a/../../x.h");
    const root = join(made, "0", "0");
    const searched = join(root, "0");

    expect(standIn.searched).toBe(searched);
    expect(standIn.directories).toEqual([
      searched,
      join(searched, "a"),
      searched,
      root,
    ]);
    expect(standIn.file).toBe(join(root, "x.h"));
  });

  it("searches every root as deep as the furthest any name climbs", () => {
    const climb = `${"../".repeat(40)}x.h`;
    const placed = MissingHeaderStandIns.placed(made, 0, ["near.h", climb]);
    const chain = Array.from({ length: 40 }, () => "0");

    expect(MissingHeaderStandIns.canStandIn([climb], null)).toBe(true);
    expect(placed.map((standIn) => standIn.searched)).toEqual([
      join(made, "0", "0", ...chain),
      join(made, "0", "1", ...chain),
    ]);
    expect(placed[1].file).toBe(join(made, "0", "1", "x.h"));
  });

  it("names the chain what no name spells, so none lands on it", () => {
    // `../0` would land on the searched directory were the chain named `0`
    const standIn = placedAlone("../0");

    expect(MissingHeaderStandIns.canStandIn(["../0"], null)).toBe(true);
    expect(standIn.searched).toBe(join(made, "0", "0", "1"));
    expect(standIn.file).toBe(join(made, "0", "0", "0"));
  });

  it.each([
    ["names the directory it is searched from", "."],
    ["ends with a separator", "Gone/"],
    ["ends by climbing", "a/.."],
    ["lands on a directory it passes through", "a/../a"],
  ])("refuses a name that %s", (_, name) => {
    expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(false);
  });

  it.each([
    ["passes through a directory and back", "a/../b.h"],
    ["spells the directory it is in", "./x.h"],
    ["doubles a separator", "a//b.h"],
    ["climbs further than any fixed depth", `${"../".repeat(64)}x.h`],
  ])("admits a name that %s", (_, name) => {
    expect(MissingHeaderStandIns.canStandIn([name], null)).toBe(true);
  });

  it.skipIf(sep === "\\")(
    "keeps a name with a backslash inside its root where it is no separator",
    () => {
      // One directory, then sixteen levels up
      const oneDirectory = String.raw`a\b\c\d\e\f\g\h`;
      const name = `${oneDirectory}/${"../".repeat(16)}x.h`;
      const standIn = placedAlone(name);
      const root = join(made, "0", "0");

      expect(standIn.searched).toBe(
        join(root, ...Array.from({ length: 15 }, () => "0")),
      );
      expect(standIn.file).toBe(join(root, "x.h"));
    },
  );

  describe("throughRoot", () => {
    const placed = MissingHeaderStandIns.placed(made, 0, ["near.h"]);
    const searched = placed[0].searched;

    it("knows a name's own empty file", () => {
      expect(
        MissingHeaderStandIns.throughRoot(placed, join(searched, "near.h")),
      ).toEqual({ name: "near.h", empty: true });
    });

    it("takes a file reached out of a root for a miss, by its name", () => {
      const name = "../../../real/escaped.h";

      expect(
        MissingHeaderStandIns.throughRoot(placed, `${searched}${sep}${name}`),
      ).toEqual({ name, empty: false });
    });

    it("is null for a file found anywhere else", () => {
      expect(
        MissingHeaderStandIns.throughRoot(placed, join(sep, "usr", "x.h")),
      ).toBeNull();
    });

    it("tells apart roots one of whose names starts the other's", () => {
      const eleven = MissingHeaderStandIns.placed(
        made,
        0,
        Array.from({ length: 11 }, (_, index) => `n${index}.h`),
      );

      expect(
        MissingHeaderStandIns.throughRoot(
          eleven,
          join(eleven[10].searched, "n10.h"),
        ),
      ).toEqual({ name: "n10.h", empty: true });
    });
  });

  it("refuses to place a name canStandIn rules out", () => {
    expect(() => placedAlone(".")).toThrow(
      "Internal: canStandIn admits a name only where it lands on a file inside its root",
    );
  });
});
