import { describe, expect, it } from "vitest";
import PointerLevels from "../PointerLevels";

describe("PointerLevels", () => {
  it.each([
    ["Dev value", [], "Dev", false],
    ["Dev *one", [[]], "Dev*", false],
    // the last level's qualifiers are the parameter's own, which is a copy
    ["Dev *const one", [["const"]], "Dev*", true],
    ["Dev *const *slot", [["const"], []], "Dev* const*", false],
    ["Dev *const *const slot", [["const"], ["const"]], "Dev* const*", true],
    ["Dev *volatile *slot", [["volatile"], []], "Dev* volatile*", false],
    ["Dev *__const *slot", [["__const"], []], "Dev* const*", false],
    ["Dev *__const__ slot", [["__const__"]], "Dev*", true],
    ["Dev *restrict *slot", [["restrict"], []], "Dev**", false],
  ])("reads the levels of `%s`", (_written, levels, type, endsInConst) => {
    expect(PointerLevels.typeOf("Dev", levels)).toBe(type);
    expect(PointerLevels.endInConst(levels)).toBe(endsInConst);
  });
});
