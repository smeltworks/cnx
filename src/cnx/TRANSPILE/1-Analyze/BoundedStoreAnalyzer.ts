import AdrProvenance from "../../instrumentation/AdrProvenance";
import BindingSite from "../../utils/BindingSite";
import Evaluated from "../../utils/Evaluated";
import OperandTyper from "../../utils/OperandTyper";
import OverflowBounds from "../../utils/OverflowBounds";
import StatementNodes from "../../utils/StatementNodes";
import invariant from "../../utils/invariant";
import BoundedStep from "./helpers/BoundedStep";
import type IAssignmentSyntax from "../../types/syntax/IAssignmentSyntax";
import type IProgramSyntax from "../../types/syntax/IProgramSyntax";
import type IAnalysisContext from "./types/IAnalysisContext";
import type IBoundedStoreError from "./types/IBoundedStoreError";

/** ADR-044's rule tables for these two causes of E0868 */
const BOUNDED_CONSTANT = "bounded-constant";
const BOUNDED_LITERAL_STEP = "bounded-literal-step";

/**
 * ADR-044 (#2602), "Compile time first": a value known at compile time
 * that is stored into a bounded place lies inside the bounds, or the write
 * is E0868. 2.1's evaluations fold each value stored into a bounded place
 * at the place's type, an argument to a bounded parameter included, and
 * this reads that fold. A value only known at run time is narrowed into the
 * bounds where it is stored, or on entry to the parameter.
 *
 * A step a write adds to or takes from its own place is E0868 too when it is
 * not smaller than the bounds' span: on its own it is more than the place
 * can hold, since no two of its values differ by that much.
 */
class BoundedStoreAnalyzer {
  private readonly found: IBoundedStoreError[] = [];

  public constructor(private readonly context: IAnalysisContext) {}

  public analyze(program: IProgramSyntax): IBoundedStoreError[] {
    this.checkStores();
    for (const member of program.members) {
      for (const site of StatementNodes.assignments(member.declaration)) {
        this.checkStep(site);
      }
    }
    return this.found;
  }

  private checkStores(): void {
    const stores = [
      ...Evaluated.boundedStores(this.context),
      ...Evaluated.boundedArguments(this.context),
      ...Evaluated.boundedQuotients(this.context),
    ];
    for (const [value, store] of stores) {
      if (store.folded.kind !== "value") continue;
      const bounds = store.destination.overflowBounds;
      invariant(
        bounds !== null,
        "2.1 records only a store into a bounded place",
      );
      const folded = store.folded.value;
      if (OverflowBounds.holds(bounds, folded)) continue;
      const range = OverflowBounds.range(bounds);
      AdrProvenance.record(
        "044",
        value.span.line,
        BOUNDED_CONSTANT,
        store.declaredAt ?? "its-position",
      );
      this.found.push({
        code: "E0868",
        span: value.span,
        declaredAt: store.declaredAt,
        message: `Value ${folded} is outside the bounds ${range.low} to ${range.high}`,
        helpText: `A value known at compile time must lie inside a bounded place's bounds (ADR-044); store a value from ${range.low} to ${range.high}.`,
      });
    }
  }

  private checkStep(site: IAssignmentSyntax): void {
    const target = OperandTyper.typeOf(site.target, this.context);
    const bounds = target?.overflowBounds ?? null;
    if (bounds === null) return;
    const step = BoundedStep.of(site, this.context);
    if (step === null) return;
    const folded = OperandTyper.constantResultOf(step, this.context);
    if (folded.kind !== "value") return;
    const range = OverflowBounds.range(bounds);
    const span = range.high - range.low + 1n;
    const size = folded.value < 0n ? -folded.value : folded.value;
    if (size < span) return;
    const declaredAt = BindingSite.of(target?.binding ?? null, this.context);
    AdrProvenance.record(
      "044",
      step.span.line,
      BOUNDED_LITERAL_STEP,
      declaredAt ?? "its-position",
    );
    this.found.push({
      code: "E0868",
      span: step.span,
      declaredAt,
      message: `A step of ${size} is more than a place bounded ${range.low} to ${range.high} can hold`,
      helpText: `A step added to or taken from a bounded place must be smaller than its bounds' span, ${span} (ADR-044): no two of its values differ by ${size}.`,
    });
  }
}

export default BoundedStoreAnalyzer;
