import OverflowHelper from "./OverflowHelper";
import PrivateConstSpelling from "./PrivateConstSpelling";
import BindingSite from "../../utils/BindingSite";
import CompositeType from "../../utils/CompositeType";
import Evaluated from "../../utils/Evaluated";
import OperandTyper from "../../utils/OperandTyper";
import OverflowBehaviorUtils from "../../utils/OverflowBehaviorUtils";
import OverflowBounds from "../../utils/OverflowBounds";
import invariant from "../../utils/invariant";
import type IConstSpelling from "./types/IConstSpelling";
import type IPlannedBoundsNarrowing from "./types/IPlannedBoundsNarrowing";
import type IOperandType from "../../types/IOperandType";
import type IOverflowBounds from "../../types/IOverflowBounds";
import type IPlannedOverflowHelper from "../../types/IPlannedOverflowHelper";
import type IProgram from "../../types/IProgram";
import type ISourceSite from "../../types/ISourceSite";
import type ITypingContext from "../../types/ITypingContext";
import type TOverflowBehavior from "../../types/TOverflowBehavior";
import type TExpression from "../../types/syntax/TExpression";

/**
 * ADR-044 (#2602): "Every store into a bounded place is narrowed into
 * `low..high`." 2.2 decides which stored values a helper narrows, from what
 * 2.1 settled: the values its walk recorded as stored, each one's
 * destination, and each operation's bounds.
 */
class BoundsNarrowing {
  /**
   * Each written value a store writes into a bounded place that 2.1 found
   * known only at run time, with the helper that narrows it. A value fixed
   * at compile time lies inside the bounds or is E0868, so it is written as
   * it is: a call is no constant C takes in a static initializer. A value
   * whose own bounds lie inside the place's needs nothing either: a place
   * cnx alone writes is inside its bounds already, and an operation over it
   * was reduced into them. `use` records each helper.
   */
  static ofStores(
    written: ReadonlySet<TExpression>,
    typing: ITypingContext,
    use: (helper: IPlannedOverflowHelper) => void,
  ): ReadonlyMap<TExpression, IPlannedBoundsNarrowing> {
    const planned = new Map<TExpression, IPlannedBoundsNarrowing>();
    for (const [value, store] of Evaluated.boundedStores(typing)) {
      if (!written.has(value) || store.folded.kind === "value") continue;
      const narrowing = BoundsNarrowing.ofStore(
        store.destination,
        value,
        typing,
      );
      if (narrowing === null) continue;
      use(narrowing.helper);
      planned.set(value, narrowing);
    }
    return planned;
  }

  /**
   * The helper `value` is narrowed through as it lands in `destination`, or
   * null: where the value is a whole array, which an element's bounds do
   * not narrow, and where its own bounds lie inside the destination's
   */
  private static ofStore(
    destination: IOperandType,
    value: TExpression,
    typing: ITypingContext,
  ): IPlannedBoundsNarrowing | null {
    const bounds = destination.overflowBounds;
    invariant(bounds !== null, "2.1 records only a store into a bounded place");
    const valueType = OperandTyper.typeOf(value, typing);
    if (valueType !== null && valueType.dimensions.length > 0) return null;
    const own = BoundsNarrowing.trustedBoundsOf(valueType);
    if (own !== null && OverflowBounds.within(own, bounds)) return null;
    const cnxType = CompositeType.integerNameOf(destination);
    invariant(cnxType !== null, "a bounded place holds an integer (E0955)");
    return BoundsNarrowing.of(
      OverflowBehaviorUtils.fromModifier(destination.overflow),
      bounds,
      cnxType,
      typing.program,
      BindingSite.of(destination.binding, typing) ?? "its-position",
    );
  }

  /**
   * The narrowing into `bounds` at `cnxType`: the helper, and each bound
   * spelled as a value of that type. A bound at a signed type's minimum is
   * its `<stdint.h>` macro, since `-128` is a negated `int` and C has no
   * literal for `INT64_MIN` (MISRA C:2012 Rule 10.3).
   */
  static of(
    behavior: TOverflowBehavior,
    bounds: IOverflowBounds,
    cnxType: string,
    program: IProgram,
    declaredAt: ISourceSite | "its-position",
  ): IPlannedBoundsNarrowing {
    const helper = OverflowHelper.ofBounds(behavior, cnxType);
    const range = OverflowBounds.range(bounds);
    const spelled = (value: bigint): IConstSpelling => {
      if (
        !helper.types.isUnsigned &&
        value === BoundsNarrowing.minimum(helper)
      ) {
        return {
          text: helper.types.minValue,
          typeName: cnxType,
          verbatim: true,
          casts: [],
        };
      }
      const spelling = PrivateConstSpelling.ofValue(
        program,
        { kind: "value", digits: value.toString(), typeName: cnxType },
        cnxType,
      );
      invariant(spelling !== null, "an integer bound has a literal");
      return spelling;
    };
    return {
      helper,
      low: spelled(range.low),
      high: spelled(range.high),
      declaredAt,
    };
  }

  /** A signed helper type's minimum */
  private static minimum(helper: IPlannedOverflowHelper): bigint {
    const bits = BigInt(helper.cnxType.slice(1));
    return -(2n ** (bits - 1n));
  }

  /**
   * The bounds a stored value already lies inside, by what produced it: a
   * read of a place every cnx store narrows, or a call whose `return`
   * narrowed. A read C can write is narrowed where it is read (ADR-044, "A
   * read of a bounded place is always inside its bounds"). Every other form
   * is narrowed where it is stored: an operation until its chain reduces
   * into its bounds, and a parameter until it is narrowed on entry.
   */
  private static trustedBoundsOf(
    valueType: IOperandType | null,
  ): IOverflowBounds | null {
    if (valueType === null) return null;
    if (valueType.form.kind === "call") return valueType.overflowBounds;
    if (valueType.form.kind !== "declared") return null;
    const binding = valueType.binding;
    if (binding?.kind === "local" && binding.declaration.kind === "parameter") {
      return null;
    }
    return valueType.overflowBounds;
  }
}

export default BoundsNarrowing;
