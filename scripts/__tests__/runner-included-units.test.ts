/**
 * Unit tests for TestBuilder.includedBy: the units of what the units that ask
 * for no warning include, from the lists that the compiler wrote.
 */
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import TestBuilder from "../runner/TestBuilder";

describe("TestBuilder.includedBy", () => {
  let root: string;

  /** The path of a file in the folder that the compilers ran in. */
  function at(name: string): string {
    return join(root, name);
  }

  /** Writes the list of what a unit includes, as the compiler does. */
  function lists(unit: string, ...names: readonly string[]): void {
    writeFileSync(
      `${at(unit)}.d`,
      `unit: ${at(unit)} ${names.join(" \\\n ")}\n`,
    );
  }

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), "cnx-included-units-"));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("finds the unit of each header that a marked unit includes, with that unit", () => {
    lists("marked.test.c", at("marked.test.h"), at("helper.h"), "/usr/x.h");
    lists("helper.c", at("helper.h"));
    lists("other.c", at("other.h"));
    const units = ["marked.test.c", "helper.c", "other.c"].map(at);

    expect(
      TestBuilder.includedBy(root, "c", units, new Set([at("marked.test.c")])),
    ).toEqual(new Map([[at("helper.c"), at("marked.test.c")]]));
  });

  it("follows what an included unit includes, and ends where units include each other", () => {
    lists("marked.test.c", at("outer.h"));
    lists("outer.c", at("outer.h"), at("inner.h"));
    lists("inner.c", at("inner.h"), at("outer.h"), at("marked.test.h"));
    const units = ["marked.test.c", "outer.c", "inner.c"].map(at);

    expect(
      TestBuilder.includedBy(root, "c", units, new Set([at("marked.test.c")])),
    ).toEqual(
      new Map([
        [at("outer.c"), at("marked.test.c")],
        [at("inner.c"), at("marked.test.c")],
      ]),
    );
  });

  it("reads a name that is not absolute as one from the folder that the compilers ran in", () => {
    lists("marked.test.c", "below/../helper.h");
    const units = ["marked.test.c", "helper.c"].map(at);

    expect(
      TestBuilder.includedBy(root, "c", units, new Set([at("marked.test.c")])),
    ).toEqual(new Map([[at("helper.c"), at("marked.test.c")]]));
  });

  it("takes the unit of a header to have the language's extension", () => {
    lists("marked.test.cpp", at("helper.hpp"));
    const units = ["marked.test.cpp", "helper.cpp", "helper.c"].map(at);

    expect(
      TestBuilder.includedBy(
        root,
        "cpp",
        units,
        new Set([at("marked.test.cpp")]),
      ),
    ).toEqual(new Map([[at("helper.cpp"), at("marked.test.cpp")]]));
  });

  it("finds nothing for a marked unit that has no list, and never a marked unit", () => {
    lists("first.test.c", at("second.test.h"));
    const units = ["first.test.c", "second.test.c", "unlisted.test.c"].map(at);

    expect(TestBuilder.includedBy(root, "c", units, new Set(units))).toEqual(
      new Map(),
    );
  });
});
