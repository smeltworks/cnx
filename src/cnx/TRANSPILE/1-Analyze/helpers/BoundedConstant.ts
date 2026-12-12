import AdrProvenance from "../../../instrumentation/AdrProvenance";
import OverflowBounds from "../../../utils/OverflowBounds";
import type IOverflowBounds from "../../../types/IOverflowBounds";
import type ISourceSite from "../../../types/ISourceSite";
import type TExpression from "../../../types/syntax/TExpression";
import type IBaseAnalysisError from "../types/IBaseAnalysisError";

/** ADR-044's rule table for this cause of E0868 */
const BOUNDED_CONSTANT = "bounded-constant";

/**
 * ADR-044 (#2602), "Compile time first": a value known at compile time that
 * is stored into a bounded place lies inside its bounds, or the write is
 * E0868. A store, an argument and a quotient are one value each, and each
 * element a slice writes is one byte run of its source. All of them are
 * reported here, in one form.
 */
class BoundedConstant {
  /**
   * The E0868 for `folded`, the value `value` stores, where it lies outside
   * `bounds`; null where it lies inside them
   */
  static outside(
    value: TExpression,
    folded: bigint,
    bounds: IOverflowBounds,
    declaredAt: ISourceSite | undefined,
  ): IBaseAnalysisError | null {
    if (OverflowBounds.holds(bounds, folded)) return null;
    const range = OverflowBounds.range(bounds);
    AdrProvenance.record(
      "044",
      value.span.line,
      BOUNDED_CONSTANT,
      declaredAt ?? "its-position",
    );
    return {
      code: "E0868",
      span: value.span,
      declaredAt,
      message: `Value ${folded} is outside the bounds ${range.low} to ${range.high}`,
      helpText: `A value known at compile time must lie inside a bounded place's bounds (ADR-044); store a value from ${range.low} to ${range.high}.`,
    };
  }
}

export default BoundedConstant;
