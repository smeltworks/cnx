/**
 * Unit tests for TestPlace: where the tests are, and where each path of the
 * runner is in a place.
 */
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, parse } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

import TestPlace from "../runner/TestPlace";
import SourceModule from "../utils/SourceModule";

describe("TestPlace", () => {
  const root = join("/", "a-place");
  const place = new TestPlace(root);

  it("has every path of the runner below its root", () => {
    expect({ ...place }).toEqual({
      root,
      folder: join(root, "tests"),
      sharedInclude: join(root, "tests", "include"),
      aloneList: join(root, "tests", "alone.txt"),
      output: join(root, ".cnx", "tests"),
      writtenList: join(root, ".cnx", "tests", "written.txt"),
    });
  });

  it("is the one of cnx's own tests for the code that is about no others", () => {
    expect(TestPlace.REPOSITORY.root).toBe(SourceModule.rootDir);
  });

  it("names a file by its path from the root", () => {
    expect(place.nameOf(join(root, "tests", "math", "add.test.cnx"))).toBe(
      "tests/math/add.test.cnx",
    );
  });

  it("has what is generated for a path in a program's folder where the path is below the root", () => {
    const folder = join(place.output, "all-tests-host-c");
    expect(place.mirrorOf(folder, join(root, "tests", "math"))).toBe(
      join(folder, "tests", "math"),
    );
  });

  it.each([
    ["all-tests-host-c/tests/math/add.test.c", "tests/math/add.test.cnx"],
    ["all-tests-host-cpp/tests/math/shared.hpp", "tests/math/shared.cnx"],
    [
      "tests.own.alone-host-c/tests/own/alone.test.h",
      "tests/own/alone.test.cnx",
    ],
  ])("says that %s is generated from %s", (written, source) => {
    expect(place.sourceOf(join(place.output, written))).toBe(
      join(root, source),
    );
  });

  it("gives a compiler the folders of a file's source and of the shared headers, each generated and hand-written", () => {
    const folder = join(place.output, "all-tests-host-c");
    const output = join(folder, "tests");
    expect(
      place.includeFolders(
        folder,
        output,
        join(root, "tests", "math", "add.test.cnx"),
      ),
    ).toEqual([
      output,
      join(folder, "tests", "math"),
      join(root, "tests", "math"),
      join(folder, "tests", "include"),
      join(root, "tests", "include"),
    ]);
  });
});

describe("TestPlace.ofProject", () => {
  let project: string;

  beforeEach(() => {
    project = mkdtempSync(join(tmpdir(), "cnx-test-place-"));
    writeFileSync(join(project, "package.json"), "{}\n");
    mkdirSync(join(project, "tests", "math"), { recursive: true });
  });

  afterEach(() => {
    rmSync(project, { recursive: true, force: true });
  });

  it("is of the working folder when that has a package.json", () => {
    expect(TestPlace.ofProject(project).root).toBe(project);
  });

  it("is of the nearest folder above the working folder that has one", () => {
    const deep = join(project, "tests", "math");
    expect(TestPlace.ofProject(deep).root).toBe(project);
    writeFileSync(join(project, "tests", "package.json"), "{}\n");
    expect(TestPlace.ofProject(deep).root).toBe(join(project, "tests"));
  });

  it("says that there is no project when no folder up to the top has one", () => {
    const top = parse(project).root;
    expect(() => TestPlace.ofProject(top)).toThrow(
      `There is no package.json at or above ${top}`,
    );
  });
});
