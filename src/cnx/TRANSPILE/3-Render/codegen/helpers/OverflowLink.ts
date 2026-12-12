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
    if (reduction.ofOperands) return narrow(reduction.narrowing, [left, right]);
    const link =
      helper === null
        ? `${left} ${operator} ${right}`
        : OverflowLink.saturated(helper, left, right);
    return narrow(reduction.narrowing, [link]);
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
