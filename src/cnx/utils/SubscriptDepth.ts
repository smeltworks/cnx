import type IChainStep from "../types/IChainStep";
import type IOverIndexedRun from "./types/IOverIndexedRun";
import SubscriptClassifier from "./SubscriptClassifier";
import FunctionOperand from "./FunctionOperand";
import OperandTyper from "./OperandTyper";

/**
 * ADR-036/ADR-007: how deep each run of subscripts in a typed chain may go.
 * A run is measured against the value it applies to, so a struct field's own
 * shape decides `p.header[4][3]`, not the root `p`'s (#1114); a member access
 * or a call ends a run. Pass 2.1's E0856 and codegen's invariant both read
 * this, on the one typer's chain.
 *
 * A value the typer gives no type -- a C pointer (#2358) -- is not measured,
 * nor is one another rule decides: a C string, an opaque handle, a struct and
 * an enum value take no subscript at all (E0925, `OperatorOperandAnalyzer`),
 * and a bitmap takes no bracket index (E0883). A scalar `bool`, `char` or
 * one-bit field takes no bit index (`no_bits`, E0856); that reason is the
 * classifier's, read here rather than derived again from the type's name.
 */
class SubscriptDepth {
  /** How many subscripts the run starting at `step` may take, or null */
  static limitOf(
    step: IChainStep,
  ): { allowed: number; fieldWidth: number | null } | null {
    const indexed = step.before;
    if (indexed === null) return null;
    if (step.subscriptRejection === "no_bits") {
      const width = indexed.bitWidth ?? 1;
      return {
        allowed: 0,
        fieldWidth: step.beforeIsBitField ? width : null,
      };
    }
    if (step.beforeIsBitField) {
      // A bitmap's 1-bit field is rejected as `no_bits` above; a wider field
      // takes one bit index (ADR-007, ADR-034)
      const width = indexed.bitWidth ?? 1;
      return { allowed: 1, fieldWidth: width };
    }
    // #2065: a function is one value with no bits of its own: an array of
    // functions takes a subscript per dimension, and a function none
    if (FunctionOperand.isFunctionTyped(indexed)) {
      return { allowed: indexed.dimensions.length, fieldWidth: null };
    }
    // A string's one subscript of its own is its character, and a character
    // takes none (#2357, ADR-045)
    if (OperandTyper.isString(indexed)) {
      return { allowed: indexed.dimensions.length + 1, fieldWidth: null };
    }
    if (indexed.typeName === null) return null;
    const allowed = SubscriptClassifier.depthLimit(
      indexed.typeName,
      indexed.dimensions.length,
    );
    return allowed === null ? null : { allowed, fieldWidth: null };
  }

  /**
   * Whether the run at `at` takes a string's substring (`name[0, 3]`), which is
   * a string and takes a subscript of its own (ADR-007 §1), so counting from
   * the first string says nothing about it. cnx does not lower one yet (#1757).
   */
  private static takesSubstring(
    steps: readonly IChainStep[],
    at: number,
  ): boolean {
    const indexed = steps[at].before;
    if (indexed === null || !OperandTyper.isString(indexed)) return false;
    const own = steps[at + indexed.dimensions.length];
    return own?.subscript === "array_slice";
  }

  /**
   * Every over-indexed run in a chain whose last `steps.length` ops the
   * typer typed (the ones before them name its head). A later `no_bits`
   * rejection is reported when the run's leading value has no depth limit of
   * its own -- `1[0]` is a bool, so `1[0][0]` is E0856 -- but not when the
   * leading check already found the same run over-indexed.
   */
  static overIndexed(
    ops: ReadonlyArray<{ readonly kind: string }>,
    steps: readonly IChainStep[],
  ): IOverIndexedRun[] {
    const first = ops.length - steps.length;
    const found: IOverIndexedRun[] = [];
    let index = first;
    while (index < ops.length) {
      const start = index;
      while (ops[index]?.kind === "subscript") index += 1;
      if (index === start) {
        index += 1;
        continue;
      }
      if (SubscriptDepth.takesSubstring(steps, start - first)) continue;
      const count = index - start;
      const step = steps[start - first];
      const limit = SubscriptDepth.limitOf(step);
      if (limit !== null && step.before !== null && count > limit.allowed) {
        found.push({ start, count, indexed: step.before, ...limit });
        continue;
      }
      for (let offset = 1; offset < count; offset += 1) {
        const later = steps[start - first + offset];
        if (later?.subscriptRejection !== "no_bits") continue;
        const laterLimit = SubscriptDepth.limitOf(later);
        if (laterLimit === null || later.before === null) break;
        found.push({
          start: start + offset,
          count: count - offset,
          indexed: later.before,
          ...laterLimit,
        });
        break;
      }
    }
    return found;
  }
}

export default SubscriptDepth;
