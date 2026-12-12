import { describe, expect, it } from "vitest";
import OverflowLink from "../OverflowLink";
import OverflowHelper from "../../../../2-Plan/OverflowHelper";
import type IPlannedLinkReduction from "../../../../2-Plan/types/IPlannedLinkReduction";
import type TNarrowBounds from "../../../../2-Plan/types/TNarrowBounds";

const spelled = (text: string) => ({
  text,
  typeName: "u8",
  verbatim: false,
  casts: [],
});

const narrow: TNarrowBounds = (narrowing, values) =>
  `${narrowing.helper.name}(${[...values, narrowing.low.text, narrowing.high.text].join(", ")})`;

const reduction = (ofOperands: boolean): IPlannedLinkReduction => ({
  narrowing: {
    helper: ofOperands
      ? OverflowHelper.ofBoundedOperation("add", "u8")
      : OverflowHelper.ofBounds("clamp", "u8"),
    low: spelled("0U"),
    high: spelled("100U"),
    declaredAt: "its-position",
  },
  ofOperands,
});

const saturating = OverflowHelper.of("clamp", "+", "u8", null, false);

describe("OverflowLink (ADR-044)", () => {
  it("is plain C arithmetic with neither a helper nor bounds", () => {
    expect(OverflowLink.render("a", "|", "b", null, null, narrow)).toBeNull();
  });

  it("saturates through its helper where it has no bounds", () => {
    expect(OverflowLink.render("a", "+", "b", saturating, null, narrow)).toBe(
      "cnx_clamp_add_u8(a, b)",
    );
  });

  it("narrows its saturated value into its operands' bounds", () => {
    expect(
      OverflowLink.render("a", "+", "b", saturating, reduction(false), narrow),
    ).toBe("cnx_clamp_bounds_u8(cnx_clamp_add_u8(a, b), 0U, 100U)");
  });

  it("narrows plain C arithmetic, which has no helper", () => {
    expect(
      OverflowLink.render("a", "|", "b", null, reduction(false), narrow),
    ).toBe("cnx_clamp_bounds_u8(a | b, 0U, 100U)");
  });

  it("computes a `wrap` link from both operands in its own helper", () => {
    expect(
      OverflowLink.render("a", "+", "b", null, reduction(true), narrow),
    ).toBe("cnx_wrap_bounds_add_u8(a, b, 0U, 100U)");
  });

  // #2418: a unary `-` is the link `0 - operand`
  it("narrows a negation as it is written where it saturates", () => {
    expect(
      OverflowLink.negation(
        "n",
        "cnx_clamp_neg_i8(n)",
        reduction(false),
        narrow,
      ),
    ).toBe("cnx_clamp_bounds_u8(cnx_clamp_neg_i8(n), 0U, 100U)");
  });

  it("computes a `wrap` negation from zero and its operand", () => {
    expect(
      OverflowLink.negation("n", "cnx_wrap_neg_i8(n)", reduction(true), narrow),
    ).toBe("cnx_wrap_bounds_add_u8(0, n, 0U, 100U)");
  });
});
