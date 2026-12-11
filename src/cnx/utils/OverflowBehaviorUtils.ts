import type IOperandType from "../types/IOperandType";
import type TOverflowBehavior from "../types/TOverflowBehavior";
import type IOverflowBounds from "../types/IOverflowBounds";
import type IOperationOverflow from "../types/IOperationOverflow";
import OverflowBounds from "./OverflowBounds";

/**
 * ADR-044 overflow behavior, decoded from a declaration's `clamp`/`wrap`
 * modifier.
 *
 * Issue #1303: this decision used to be spelled inline in
 * `TypeRegistrationEngine`, the only site that read the modifier at all -- and
 * that site lives in the OUTPUT layer, so it ran solely for the file being
 * generated. A `u8` reached codegen from an included `.cnx` with its declared
 * behavior already gone, and the same statement clamped locally while it
 * wrapped across a file boundary.
 *
 * Keeping the decode here means the symbols layer can author the fact onto the
 * symbol (where it travels across files) without restating the rule that
 * "absent means clamp" -- restating it is what let the two paths diverge.
 */
class OverflowBehaviorUtils {
  /**
   * `clamp` is ADR-044's default: absent modifier means clamp, never wrap.
   * The modifier arrives as 1.2 lowered it (`SyntaxLowering.overflow`, #1991).
   */
  static fromModifier(modifier: TOverflowBehavior | null): TOverflowBehavior {
    return modifier ?? "clamp";
  }

  /**
   * ADR-044: the behavior an operation runs with. `--debug` makes every
   * overflow panic, `wrap` as well as `clamp` (#2408), and the panic body is
   * the `clamp` helper family's, so under it a `wrap` operation is planned as
   * a `clamp` one.
   */
  static underDebug(
    behavior: TOverflowBehavior,
    debugMode: boolean,
  ): TOverflowBehavior {
    return debugMode ? "clamp" : behavior;
  }

  /**
   * ADR-044, "An operation follows its operands' modifiers": whether a
   * composite's arithmetic saturates or wraps, and the bounds its exact value
   * is reduced into, from its value leaves. Of the leaves that count:
   *
   * | their modifiers            | the operation                         |
   * | -------------------------- | ------------------------------------- |
   * | all one `wrap(low, high)`  | the exact value, wrapped into the bounds |
   * | all one `clamp(low, high)` | the exact value, clamped into the bounds |
   * | all a bare `wrap`          | wraps at the type's limits            |
   * | anything else              | saturates at the type's limits        |
   *
   * "Anything else" is a bare `clamp`, a mix, different bounds, and a
   * bounded leaf beside a bare one: safety wins a mix, so one saturating
   * operand makes the result saturate (#231's bounds guards). Bounds are
   * compared by their settled values (`OverflowBounds.same`). Both are null
   * when no leaf is counted -- only literals, which 1.4 folds -- and the
   * expression is left alone.
   *
   * A leaf counts when it is a declared value: a named variable, a struct
   * field (its own modifier, #1411), an array element (its array's, #1887),
   * a call result (its return type's, #1703) or a cast (its own modifier, else
   * its operand's, #1703). A parameter (#1681) and a `for` variable (#1667)
   * count by their declarations like any local.
   *
   * Every integer value but a literal counts, and a literal cast, `(u8)1`,
   * is no more counted than its literal. A C or C++ header's value -- a
   * call, a variable, an array's element, a struct's field -- has no `clamp`
   * or `wrap` of its own, and the operator reading it is cnx code, so
   * ADR-044's default decides it: it clamps. C keeps only what is C -- a
   * header function's body, a macro's own expansion (#2409).
   */
  static operationOf(
    leaves: ReadonlyArray<IOperandType | null>,
  ): IOperationOverflow {
    const counted = leaves.filter(OverflowBehaviorUtils.counts);
    const first = counted[0];
    if (first === undefined) return { overflow: null, overflowBounds: null };
    const behavior = OverflowBehaviorUtils.fromModifier(first.overflow);
    const bounds = first.overflowBounds;
    const alike = counted.every(
      (leaf) =>
        OverflowBehaviorUtils.fromModifier(leaf.overflow) === behavior &&
        OverflowBehaviorUtils.sameBounds(leaf.overflowBounds, bounds),
    );
    if (!alike) return { overflow: "clamp", overflowBounds: null };
    return { overflow: behavior, overflowBounds: bounds };
  }

  /** Two leaves' bounds agree: both bare, or the same settled range */
  private static sameBounds(
    a: IOverflowBounds | null,
    b: IOverflowBounds | null,
  ): boolean {
    if (a === null || b === null) return a === b;
    return OverflowBounds.same(a, b);
  }

  /** Whether a leaf counts toward an operation's behavior */
  private static counts(leaf: IOperandType | null): leaf is IOperandType {
    if (leaf === null) return false;
    if (leaf.category !== "signed" && leaf.category !== "unsigned") {
      return false;
    }
    if (leaf.form.kind === "literal") return false;
    return !(leaf.form.kind === "cast" && leaf.form.ofLiteral);
  }
}

export default OverflowBehaviorUtils;
