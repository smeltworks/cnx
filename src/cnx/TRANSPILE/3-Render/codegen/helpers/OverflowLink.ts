import type IPlannedLinkReduction from "../../../2-Plan/types/IPlannedLinkReduction";
import type TNarrowBounds from "../../../2-Plan/types/TNarrowBounds";
import type IPlannedOverflowHelper from "../../../../types/IPlannedOverflowHelper";

/**
 * ADR-044: one link `left operator right` of an integer operation, written
 * as 2.2 planned it. A link of an expression and the one link of a compound
 * assignment are written here, so `x op<- v` and `x <- x op v` cannot
 * differ (#2602).
 */
class OverflowLink {
  /**
   * The link through its overflow helper, and narrowed into its operands'
   * bounds where it reduces into them; null when it is plain C arithmetic
   */
  static render(
    left: string,
    operator: string,
    right: string,
    helper: IPlannedOverflowHelper | null,
    reduction: IPlannedLinkReduction | null,
    narrow: TNarrowBounds,
  ): string | null {
    if (reduction === null) {
      return helper === null
        ? null
        : OverflowLink.saturated(helper, left, right);
    }
    return OverflowLink.reduced(
      left,
      operator,
      right,
      helper,
      reduction,
      narrow,
    );
  }

  /**
   * A link that ends inside bounds: a `wrap` reduction computes the exact
   * value in its own helper; any other link is computed, then narrowed
   */
  static reduced(
    left: string,
    operator: string,
    right: string,
    helper: IPlannedOverflowHelper | null,
    reduction: IPlannedLinkReduction,
    narrow: TNarrowBounds,
  ): string {
    return OverflowLink.ofOperands(
      [left, right],
      () =>
        helper === null
          ? `${left} ${operator} ${right}`
          : OverflowLink.saturated(helper, left, right),
      reduction,
      narrow,
    );
  }

  /**
   * ADR-044 (#2418, #2602): a unary `-` over a bounded operand, the link
   * `0 - operand`. `written` is the negation as it is written where it does
   * not reduce: through its saturating helper, or plain C.
   */
  static negation(
    operand: string,
    written: string,
    reduction: IPlannedLinkReduction,
    narrow: TNarrowBounds,
  ): string {
    return OverflowLink.ofOperands(
      ["0", operand],
      () => written,
      reduction,
      narrow,
    );
  }

  /**
   * A reduction's helper over the link's `operands` where it computes the
   * operation (`wrap`), else over the link as `written`
   */
  private static ofOperands(
    operands: readonly string[],
    written: () => string,
    reduction: IPlannedLinkReduction,
    narrow: TNarrowBounds,
  ): string {
    return reduction.ofOperands
      ? narrow(reduction.narrowing, operands)
      : narrow(reduction.narrowing, [written()]);
  }

  private static saturated(
    helper: IPlannedOverflowHelper,
    left: string,
    right: string,
  ): string {
    return `${helper.name}(${left}, ${right})`;
  }
}

export default OverflowLink;
