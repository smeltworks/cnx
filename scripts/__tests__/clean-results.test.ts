/**
 * Unit tests for CleanResults: what the store keeps, what it drops, and that a
 * damaged store is an empty one.
 */
import {
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import CleanResults from "../validate-c/CleanResults";

describe("CleanResults", () => {
  let dir: string;
  let path: string;

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), "cnx-clean-results-"));
    path = join(dir, "nested", "store.json");
  });

  afterEach(() => {
    vi.restoreAllMocks();
    rmSync(dir, { recursive: true, force: true });
  });

  function stored(): CleanResults {
    const store = CleanResults.empty(path);
    store.remember("a.c", "key-a");
    store.remember("b.c", "key-b");
    store.write();
    return store;
  }

  it("knows a file by the key it was remembered with, and no other", () => {
    stored();
    const store = CleanResults.load(path, ["a.c", "b.c"]);
    expect(store.isClean("a.c", "key-a")).toBe(true);
    expect(store.isClean("a.c", "key-b")).toBe(false);
    expect(store.isClean("c.c", "key-a")).toBe(false);
  });

  it("leaves nothing beside the store", () => {
    stored();
    expect(readdirSync(join(dir, "nested"))).toEqual(["store.json"]);
  });

  it("drops a file that is no longer checked", () => {
    stored();
    CleanResults.load(path, ["b.c"]).write();
    expect(readFileSync(path, "utf-8")).not.toContain("a.c");
    expect(readFileSync(path, "utf-8")).toContain("b.c");
  });

  it("writes during a long run, so that a stopped one keeps its work", () => {
    const store = CleanResults.empty(path);
    for (let index = 0; index < 100; index++) {
      store.remember(`${index}.c`, "key");
    }
    expect(CleanResults.load(path, ["0.c"]).isClean("0.c", "key")).toBe(true);
  });

  it.each([
    ["cut short", (text: string) => text.slice(0, -5)],
    ["empty", () => ""],
    ["not JSON", () => "\u0000\u0001"],
    ["another shape", () => '{"a.c":"key-a"}'],
    ["null", () => "null"],
    ["entries of another shape", () => '[["a.c"],["a.c",1],"a.c",null]'],
  ])("knows nothing when the store is %s", (_what, damage) => {
    stored();
    writeFileSync(path, damage(readFileSync(path, "utf-8")), "utf-8");
    const store = CleanResults.load(path, ["a.c", "b.c"]);
    expect(store.isClean("a.c", "key-a")).toBe(false);
    expect(store.isClean("b.c", "key-b")).toBe(false);
  });

  it("says so, and goes on, when it cannot write", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    writeFileSync(join(dir, "file"), "", "utf-8");
    CleanResults.empty(join(dir, "file", "store.json")).write();
    expect(warn).toHaveBeenCalledOnce();
  });
});
