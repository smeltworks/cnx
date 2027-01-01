import { join, sep } from "node:path";
import { describe, expect, it } from "vitest";

import PathWithin from "../PathWithin";

describe("PathWithin.tail", () => {
  const root = join(sep, "work", "project");

  it.each([
    [
      "a file below the root",
      join(root, "src", "main.c"),
      join("src", "main.c"),
    ],
    ["the root itself", root, ""],
    [
      "a directory whose name starts with two dots",
      join(root, "..cache", "a"),
      join("..cache", "a"),
    ],
  ])("%s is inside", (_name, path, tail) => {
    expect(PathWithin.tail(root, path)).toBe(tail);
  });

  it.each([
    ["the root's parent", join(sep, "work")],
    ["a sibling of the root", join(sep, "work", "other", "main.c")],
    [
      "a sibling whose name starts with the root's",
      join(sep, "work", "project2"),
    ],
    ["a path that leaves through ..", join(root, "..", "other")],
  ])("%s is outside", (_name, path) => {
    expect(PathWithin.tail(root, path)).toBeNull();
  });
});
