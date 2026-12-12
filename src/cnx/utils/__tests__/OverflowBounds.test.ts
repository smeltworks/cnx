import { describe, expect, it } from "vitest";
import OverflowBounds from "../OverflowBounds";
import type IOverflowBounds from "../../types/IOverflowBounds";
import type TSettledBound from "../../types/TSettledBound";

/** Settled bounds as 1.4 leaves them; the expressions play no part here */
const bounds = (
  low: TSettledBound | null,
  high: TSettledBound | null,
): IOverflowBounds => ({
  at: { line: 1, column: 0 },
  lowExpr: { kind: "literal", digits: "0", text: "0", typeName: null },
  highExpr: { kind: "literal", digits: "0", text: "0", typeName: null },
  low,
  high,
});

const value = (digits: string): TSettledBound => ({ kind: "value", digits });

describe("OverflowBounds (ADR-044, #2602)", () => {
  describe("same", () => {
    it("matches two ranges with the same settled values", () => {
      expect(
        OverflowBounds.same(
          bounds(value("0"), value("9")),
          bounds(value("0"), value("9")),
        ),
      ).toBe(true);
    });

    it("tells apart ranges that differ in either bound", () => {
      const base = bounds(value("0"), value("9"));
      expect(OverflowBounds.same(base, bounds(value("1"), value("9")))).toBe(
        false,
      );
      expect(OverflowBounds.same(base, bounds(value("0"), value("10")))).toBe(
        false,
      );
    });

    it("matches nothing when a bound has no value, which E0955 reports", () => {
      const unfixed = bounds(value("0"), {
        kind: "notConstant",
        reason: "variable",
        spelling: "limit",
        at: null,
      });
      expect(OverflowBounds.same(unfixed, unfixed)).toBe(false);
      expect(OverflowBounds.same(unfixed, bounds(value("0"), null))).toBe(
        false,
      );
    });
  });

  describe("valueOf", () => {
    it("reads a u64 bound past 2^53 exactly", () => {
      expect(OverflowBounds.valueOf(value("18446744073709551615"))).toBe(
        18446744073709551615n,
      );
    });

    it("has no value for an unsettled or a failed bound", () => {
      expect(OverflowBounds.valueOf(null)).toBeNull();
      expect(
        OverflowBounds.valueOf({ kind: "overflow", typeName: "u8" }),
      ).toBeNull();
    });
  });
});
