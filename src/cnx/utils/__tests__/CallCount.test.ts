/**
 * Unit tests for CallCount: the calls it counts, and that it leaves the
 * functions it counts as they were.
 */
import { describe, expect, it } from "vitest";
import CallCount from "../__testUtils__/CallCount";

describe("CallCount", () => {
  it("counts the calls of each function it names, which do their work", () => {
    expect(
      CallCount.during(
        () => [[1, 2].includes(2), [1, 2].indexOf(2), [1, 2].at(1)],
        Array.prototype,
        ["includes", "indexOf"],
      ),
    ).toEqual({ result: [true, 1, 2], calls: 2 });
  });

  it("counts a call by what it gives", () => {
    expect(
      CallCount.during(
        () => [[1, 2].includes(2), [1, 2].includes(3)],
        Array.prototype,
        ["includes"],
        (_on, given) => given === true,
      ),
    ).toEqual({ result: [true, false], calls: 1 });
  });

  it("counts a call by the object it is made on, as that is at the call", () => {
    const list = [1];
    expect(
      CallCount.during(
        () => {
          const before = list.includes(2);
          list.push(2);
          return [before, list.includes(2)];
        },
        Array.prototype,
        ["includes"],
        (on) => on.length > 1,
      ),
    ).toEqual({ result: [false, true], calls: 1 });
  });

  it("counts no call it makes itself to put its counting in place", () => {
    expect(
      CallCount.during(() => "nothing called", Array.prototype, [
        Symbol.iterator,
        "includes",
      ]),
    ).toEqual({ result: "nothing called", calls: 0 });
  });

  it("leaves the functions as they were, though what runs throws", () => {
    const before = Object.getOwnPropertyDescriptor(Array.prototype, "includes");
    expect(() =>
      CallCount.during(
        () => {
          throw new Error("stopped");
        },
        Array.prototype,
        ["includes"],
      ),
    ).toThrow("stopped");
    const after = Object.getOwnPropertyDescriptor(Array.prototype, "includes");
    expect(after).toEqual(before);
    expect(after?.value).toBe(before?.value);
  });
});
