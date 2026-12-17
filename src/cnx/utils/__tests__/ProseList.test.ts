import { describe, expect, it } from "vitest";
import ProseList from "../ProseList";

describe("ProseList", () => {
  it.each([
    [[], ""],
    [["a"], "'a'"],
    [["a", "b"], "'a' and 'b'"],
    [["a", "b", "c"], "'a', 'b' and 'c'"],
  ])("quotes %j as %j", (names, prose) => {
    expect(ProseList.of(names)).toBe(prose);
  });

  it("counts the items past the most it names", () => {
    expect(ProseList.join(["x", "y", "z", "w"], 2)).toBe("x, y and 2 more");
    expect(ProseList.join(["x", "y"], 2)).toBe("x and y");
  });
});
