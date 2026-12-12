/**
 * Unit tests for RegisterMmio: which write-only register bit ranges 2.2
 * plans as one memory access. Moved from RegisterUtils' tests when 2.3 stopped
 * asking (#2022).
 */

import { describe, expect, it } from "vitest";
import RegisterMmio from "../RegisterMmio";

describe("RegisterMmio.accessType", () => {
  it.each([
    ["a start that is not constant", undefined, 8],
    ["a width that is not constant", 0, undefined],
    ["a start that is not byte-aligned", 3, 8],
    ["a width that is not 8, 16 or 32", 0, 12],
  ])("is null for %s", (_case, start, width) => {
    expect(RegisterMmio.accessType(start, width)).toBeNull();
  });

  it.each([
    [0, 8, "uint8_t"],
    [8, 16, "uint16_t"],
    [0, 32, "uint32_t"],
  ])(
    "writes a byte-aligned range at bit %i, %i bits wide, through %s",
    (start, width, cType) => {
      expect(RegisterMmio.accessType(start, width)).toBe(cType);
    },
  );
});
