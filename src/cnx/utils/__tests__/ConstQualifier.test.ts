import { describe, expect, it } from "vitest";
import ConstQualifier from "../ConstQualifier";

describe("ConstQualifier", () => {
  it("writes const for a read-only binding of a plain type", () => {
    expect(ConstQualifier.prefix("uint32_t", true)).toBe("const ");
  });

  it("writes nothing for a mut binding", () => {
    expect(ConstQualifier.prefix("uint32_t", false)).toBe("");
  });

  it("writes nothing when the C type already spells const (#2311)", () => {
    expect(ConstQualifier.prefix("const char*", true)).toBe("");
  });

  // #2205: a read-only array parameter's element and the temporary a list is
  // passed for it as are written alike, a pointer element const itself
  it.each([
    ["uint8_t", "const uint8_t"],
    ["const uint8_t", "const uint8_t"],
    ["const char*", "const char* const"],
    ["Dev*", "Dev* const"],
  ])("writes a read-only array's %s element as %s", (cType, written) => {
    expect(ConstQualifier.readOnlyElement(cType)).toBe(written);
  });

  it("reads const only as the leading qualifier", () => {
    expect(ConstQualifier.isSpelled("const char*")).toBe(true);
    expect(ConstQualifier.isSpelled("constant_t")).toBe(false);
    expect(ConstQualifier.isSpelled("char*")).toBe(false);
  });
});
