import { describe, expect, it } from "vitest";

import DependencyList from "../DependencyList";

describe("DependencyList.namesOf", () => {
  it("lists the names after the target, over continued lines", () => {
    const text = "unit: /a/one.c /a/one.h \\\n /a/two.h \\\r\n /a/three.h\n";

    expect(DependencyList.namesOf(text, "unit")).toEqual([
      "/a/one.c",
      "/a/one.h",
      "/a/two.h",
      "/a/three.h",
    ]);
  });

  it("gives a space, a # and a $ in a path back", () => {
    const text = String.raw`unit: /a/my\ file.h /a/c\#.h /a/pay$$.h`;

    expect(DependencyList.namesOf(text, "unit")).toEqual([
      "/a/my file.h",
      "/a/c#.h",
      "/a/pay$.h",
    ]);
  });

  it("has no names in a text that is no list for the target", () => {
    expect(DependencyList.namesOf("other: /a/one.c", "unit")).toEqual([]);
    expect(DependencyList.namesOf("", "unit")).toEqual([]);
  });

  it("has no names in a list that names no file", () => {
    expect(DependencyList.namesOf("unit:\n", "unit")).toEqual([]);
  });
});
