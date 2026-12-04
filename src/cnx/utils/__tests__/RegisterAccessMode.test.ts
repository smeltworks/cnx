import { describe, expect, it } from "vitest";
import BitUtils from "../BitUtils";
import RegisterAccessMode from "../RegisterAccessMode";

/**
 * What each access mode means for a write, one row per mode (ADR-004,
 * ADR-072 Part 2). The analyzer, the planner and the renderer all read
 * these answers, so a mode that drifts here drifts everywhere at once.
 */
describe("RegisterAccessMode", () => {
  it("knows every access mode the grammar spells, and nothing else", () => {
    for (const mode of ["rw", "ro", "wo", "w1c", "w0c", "w1s"]) {
      expect(RegisterAccessMode.isAccessMode(mode)).toBe(true);
    }
    for (const other of ["", "{", "w0s", "toString", "constructor"]) {
      expect(RegisterAccessMode.isAccessMode(other)).toBe(false);
    }
  });

  it.each([
    ["rw", false, null, false],
    ["ro", false, null, false],
    ["wo", true, 0, true],
    ["w1s", true, 0, true],
    ["w1c", true, 0, true],
    // ADR-072 Part 2: the mirror of w1c, and always stored whole
    ["w0c", true, 1, false],
    [undefined, false, null, false],
  ] as const)(
    "%s: stored without a read %s, ignores %s, narrows a byte range %s",
    (mode, storedWithoutRead, ignoredBit, narrows) => {
      expect(RegisterAccessMode.isStoredWithoutRead(mode)).toBe(
        storedWithoutRead,
      );
      expect(RegisterAccessMode.ignoredBit(mode)).toBe(ignoredBit);
      expect(RegisterAccessMode.narrowsByteAlignedRange(mode)).toBe(narrows);
    },
  );

  describe("isIgnoredValue", () => {
    it("is a zero, at any width, for a member that ignores 0", () => {
      expect(RegisterAccessMode.isIgnoredValue(0, 0, 1)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(0, 0, null)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(0, 1, 1)).toBe(false);
    });

    it("is every bit written 1 for a member that ignores 1", () => {
      expect(RegisterAccessMode.isIgnoredValue(1, 1, 1)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 0xf, 4)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 0xffffffff, 32)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 0, 1)).toBe(false);
      expect(RegisterAccessMode.isIgnoredValue(1, 0x7, 4)).toBe(false);
      expect(RegisterAccessMode.isIgnoredValue(1, 0x1f, 4)).toBe(false);
    });

    it("judges one bit by C's truth of the value, the bit the write stores", () => {
      // `[3] <- 2` stores 1, as `boolToInt` converts it: ignored by w0c, a
      // set on w1c (review of #2604)
      expect(RegisterAccessMode.isIgnoredValue(1, 2, 1)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 3, 1)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(0, 2, 1)).toBe(false);
    });

    it("judges one bit by the same truth rule that emits it", () => {
      // One rule, `BitUtils.truthBit`: the bit E0872 judges is the bit
      // `boolToInt` and the w0c single-bit store write, so the diagnostic
      // and the emitted code cannot disagree on any value
      for (const value of [0, 1, 2, 3, 0xff, -1, 0x80000000]) {
        const stored =
          BitUtils.boolToInt(String(value), value) === "1U" ? 1 : 0;
        expect(BitUtils.truthBit(value)).toBe(stored);
        expect(RegisterAccessMode.isIgnoredValue(1, value, 1)).toBe(
          stored === 1,
        );
        expect(RegisterAccessMode.isIgnoredValue(0, value, 1)).toBe(
          stored === 0,
        );
      }
    });

    it("decides nothing it cannot know exactly", () => {
      // A width known only at run time, and a value past 2^53, which a
      // number does not hold exactly
      expect(RegisterAccessMode.isIgnoredValue(1, 0xf, null)).toBe(false);
      expect(RegisterAccessMode.isIgnoredValue(1, 2 ** 60, 60)).toBe(false);
    });
  });
});
