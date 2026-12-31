import { describe, expect, it } from "vitest";
import ReachOrder from "../ReachOrder";

const graph = (
  edges: Record<string, readonly string[]>,
): ReadonlyMap<string, readonly string[]> => new Map(Object.entries(edges));

describe("ReachOrder", () => {
  it("puts a file after the files it includes, in the order it names them", () => {
    const order = ReachOrder.of(
      ["hub"],
      graph({ hub: ["first", "second"], first: [], second: [] }),
    );
    expect(order).toEqual(["first", "second", "hub"]);
  });

  it("follows the order of the directives, not of the names", () => {
    const order = ReachOrder.of(
      ["hub"],
      graph({ hub: ["second", "first"], first: [], second: [] }),
    );
    expect(order).toEqual(["second", "first", "hub"]);
  });

  it("reads an include's own includes before the next directive", () => {
    // Dependency order puts `leaf` and `second` in one layer; the text is
    // reached through `first`, so `leaf` and `first` come before `second`.
    const order = ReachOrder.of(
      ["hub"],
      graph({ hub: ["first", "second"], first: ["leaf"], second: [] }),
    );
    expect(order).toEqual(["leaf", "first", "second", "hub"]);
  });

  it("lists a file once, where it is first reached", () => {
    const order = ReachOrder.of(
      ["hub"],
      graph({
        hub: ["first", "second"],
        first: ["shared"],
        second: ["shared"],
      }),
    );
    expect(order).toEqual(["shared", "first", "second", "hub"]);
  });

  it("does not read a file again when it includes its includer", () => {
    const order = ReachOrder.of(
      ["first"],
      graph({ first: ["second"], second: ["first"] }),
    );
    expect(order).toEqual(["second", "first"]);
  });

  it("starts from each root in turn, and skips a root already reached", () => {
    const order = ReachOrder.of(
      ["one", "two", "shared"],
      graph({ one: ["shared"], two: ["shared", "other"] }),
    );
    expect(order).toEqual(["shared", "one", "other", "two"]);
  });
});
