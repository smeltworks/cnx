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

  // #2151: the path 1.1 found the file has in its own project
  it("has the path another project's file has in that project", () => {
    const withLibrary = {
      ...anchor,
      otherProjectPaths: new Map([["/elsewhere/lib/a.cnx", "lib/a.cnx"]]),
    };

    expect(IncludeGuards.identity(withLibrary, "/elsewhere/lib/a.cnx")).toBe(
      "lib/a.cnx",
    );
    // Control: a file that is not in the list is measured as before
    expect(IncludeGuards.identity(withLibrary, "/elsewhere/lib/b.cnx")).toBe(
      "b.cnx",
    );
    expect(IncludeGuards.identity(withLibrary, "/proj/src/a.cnx")).toBe(
      "src/a.cnx",
    );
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
