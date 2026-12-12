import BindingSite from "../../utils/BindingSite";
import Evaluated from "../../utils/Evaluated";
import OverflowBounds from "../../utils/OverflowBounds";
import invariant from "../../utils/invariant";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IBoundedStoreError from "./types/IBoundedStoreError";

/**
 * ADR-044 (#2602), "Compile time first": a value known at compile time
 * that is stored into a bounded place lies inside the bounds, or the write
 * is E0868. 2.1's evaluations fold each value stored into a bounded place
 * at the place's type, and this reads that fold. A value only known at run
 * time is narrowed into the bounds where it is stored.
 */
class BoundedStoreAnalyzer {
  private readonly found: IBoundedStoreError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(): IBoundedStoreError[] {
    for (const [value, store] of Evaluated.boundedStores(this.context)) {
      if (store.folded.kind !== "value") continue;
      const bounds = store.destination.overflowBounds;
      invariant(
        bounds !== null,
        "2.1 records only a store into a bounded place",
      );
      const range = OverflowBounds.range(bounds);
      const folded = store.folded.value;
      if (folded >= range.low && folded <= range.high) continue;
      this.found.push({
        code: "E0868",
        span: value.span,
        declaredAt: BindingSite.of(store.destination.binding, this.context),
        message: `Value ${folded} is outside the bounds ${range.low} to ${range.high}`,
        helpText: `A value known at compile time must lie inside a bounded place's bounds (ADR-044); store a value from ${range.low} to ${range.high}.`,
      });
    }
    return this.found;
  }
}

export default BoundedStoreAnalyzer;
