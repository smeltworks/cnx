import { describe, expect, it } from "vitest";

import IncludeGuards from "../IncludeGuards";

describe("IncludeGuards.identity", () => {
  const anchor = { projectRoot: "/proj", directory: "/proj/src", defines: {} };

  it.each([
    [
      "a file below the project root",
      "/proj/src/can/config.cnx",
      "src/can/config.cnx",
    ],
    // #2861: `..gen` is a directory of the project, not a step out of it
    [
      "a file in a directory named with two leading dots",
      "/proj/..gen/a.cnx",
      "..gen/a.cnx",
    ],
    ["a file outside the project root", "/elsewhere/lib/a.cnx", "a.cnx"],
    ["a file beside the project root", "/proj2/a.cnx", "a.cnx"],
  ])("%s", (_name, path, identity) => {
    expect(IncludeGuards.identity(anchor, path)).toBe(identity);
  });

  it("measures from the entry's directory when there is no project root", () => {
    expect(
      IncludeGuards.identity(
        { projectRoot: undefined, directory: "/proj/src", defines: {} },
        "/proj/src/can/config.cnx",
      ),
    ).toBe("can/config.cnx");
  });
});
