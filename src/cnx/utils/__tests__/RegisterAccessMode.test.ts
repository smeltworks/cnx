import { describe, expect, it } from "vitest";
import BitUtils from "../BitUtils";
import RegisterAccessMode from "../RegisterAccessMode";
import TruthBit from "../TruthBit";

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
    });

    it("judges several bits by the bits the write stores, at their width", () => {
      // `~0`, `-1` and `0x1F` written to 4 bits store 0xF, every bit 1, which
      // w0c ignores; `0x10` and `-16` store 0x0, which w1c ignores. A range
      // error for a value too wide (#2609, #2615) is reported ahead of this;
      // until then E0872 reports what the write stores (review of #2604)
      expect(RegisterAccessMode.isIgnoredValue(1, 0xffffffff, 4)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, -1, 4)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 0x1f, 4)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(0, 0x10, 4)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(0, -16, 4)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 0x17, 4)).toBe(false);
      expect(RegisterAccessMode.isIgnoredValue(0, 0x11, 4)).toBe(false);
    });

    it("judges one bit by C's truth of the value, the bit the write stores", () => {
      // `[3] <- 2` stores 1, as `boolToInt` converts it: ignored by w0c, a
      // set on w1c (review of #2604)
      expect(RegisterAccessMode.isIgnoredValue(1, 2, 1)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 3, 1)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(0, 2, 1)).toBe(false);
    });

    it("judges one bit by the same truth rule that emits it", () => {
      // One rule, `TruthBit.of`: the bit E0872 judges is the bit `boolToInt`
      // and the w0c single-bit store write, so the diagnostic and the
      // emitted code cannot disagree on any value
      for (const value of [0, 1, 2, 3, 0xff, -1, 0x80000000]) {
        const stored =
          BitUtils.boolToInt(String(value), value) === "1U" ? 1 : 0;
        expect(TruthBit.of(value)).toBe(stored);
        expect(RegisterAccessMode.isIgnoredValue(1, value, 1)).toBe(
          stored === 1,
        );
        expect(RegisterAccessMode.isIgnoredValue(0, value, 1)).toBe(
          stored === 0,
        );
      }
    });

    it("judges a width known only at run time at the member's storage width", () => {
      // All ones over the storage is all ones over every width written into
      // it, and zeros the same: `[0, w] <- ~0` stores 1 in each bit whatever
      // w is, as `[0, w] <- 0` stores 0 (third review of #2604)
      expect(RegisterAccessMode.isIgnoredValue(1, -1, null, 32)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 0xffffffff, null, 32)).toBe(
        true,
      );
      expect(RegisterAccessMode.isIgnoredValue(1, 0xffffffff, null, 64)).toBe(
        false,
      );
      expect(RegisterAccessMode.isIgnoredValue(1, 0xfffffffe, null, 32)).toBe(
        false,
      );
      expect(RegisterAccessMode.isIgnoredValue(0, 0, null, 32)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(0, 1, null, 32)).toBe(false);
      // An unknown storage leaves only the values that hold at every width
      expect(RegisterAccessMode.isIgnoredValue(1, -1, null, null)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 0xff, null, null)).toBe(
        false,
      );
    });

    it("judges a constant past 2^53 exactly, as a bigint", () => {
      // A u64 literal is not exact as a number; 2.1 judges it as written
      const ones64 = 0xffffffffffffffffn;
      expect(RegisterAccessMode.isIgnoredValue(1, ones64, 64)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, ones64 >> 1n, 63)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, ones64 >> 4n, 60)).toBe(true);
      expect(
        RegisterAccessMode.isIgnoredValue(1, 0x0123456789abcdefn, 60),
      ).toBe(false);
      expect(RegisterAccessMode.isIgnoredValue(0, 1n << 60n, 60)).toBe(true);
      expect(RegisterAccessMode.isIgnoredValue(1, 2n, 1)).toBe(true);
    });

    it("decides nothing it cannot know exactly", () => {
      // A width known only at run time, and a value past 2^53, which a
      // number does not hold exactly: only a zero is known to store zeros
      expect(RegisterAccessMode.isIgnoredValue(1, 0xf, null)).toBe(false);
      expect(RegisterAccessMode.isIgnoredValue(0, 0x10, null)).toBe(false);
      expect(RegisterAccessMode.isIgnoredValue(1, 2 ** 60, 60)).toBe(false);
    });
  });
});
