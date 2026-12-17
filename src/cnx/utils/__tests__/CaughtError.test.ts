import { describe, it, expect } from "vitest";
import CaughtError from "../CaughtError";

describe("CaughtError.systemCodeOf", () => {
  it("reads the code of a failed call into the system", () => {
    const failed = Object.assign(new Error("name too long"), {
      code: "ENAMETOOLONG",
    });

    expect(CaughtError.systemCodeOf(failed)).toBe("ENAMETOOLONG");
  });

  it.each([
    ["an Error with no code", new Error("plain")],
    [
      "an Error whose code is no string",
      Object.assign(new Error("x"), { code: 7 }),
    ],
    ["a value that is no Error", { code: "ENOENT" }],
  ])("is null for %s", (_, thrown) => {
    expect(CaughtError.systemCodeOf(thrown)).toBeNull();
  });
});

describe("CaughtError.messageOf", () => {
  it.each([
    ["an Error", new Error("disk full"), "disk full"],
    ["an Error subclass", new TypeError("not a function"), "not a function"],
    ["a string", "plain string thrown", "plain string thrown"],
    ["a number", 42, "42"],
    ["a plain object", { code: 5 }, "[object Object]"],
    ["undefined", undefined, "undefined"],
  ])("reads %s", (_label, thrown, message) => {
    expect(CaughtError.messageOf(thrown)).toBe(message);
  });
});
