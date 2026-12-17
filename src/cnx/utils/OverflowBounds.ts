import invariant from "./invariant";
import ConstantEvaluator from "./ConstantEvaluator";
import ConstExprLowering from "./ConstExprLowering";
import type IConstantEnvironment from "./types/IConstantEnvironment";
import type IOverflowBounds from "../types/IOverflowBounds";
import type TConstExpr from "../types/TConstExpr";
import type TSettledBound from "../types/TSettledBound";
import type IOverflowBoundsSyntax from "../types/syntax/IOverflowBoundsSyntax";
import ExpressionNodes from "./ExpressionNodes";
import type IProgramSyntax from "../types/syntax/IProgramSyntax";

/**
 * ADR-044: a bounded `clamp` or `wrap`'s bounds, from what 1.2 lowered to what
 * 1.4 settled. 1.3 records them on a declaration with `declared`, and 1.4
 * folds them with `settled`, once, by the rule every value fixed at compile
 * time follows ("Values fixed at compile time").
 */
class OverflowBounds {
  /** The bounds as written, not yet settled; null for a bare modifier or none */
  static declared(
    syntax: IOverflowBoundsSyntax | null,
  ): IOverflowBounds | null {
    if (syntax === null) return null;
    return {
      at: { line: syntax.span.line, column: syntax.span.column },
      lowExpr: ConstExprLowering.lower(syntax.low),
      highExpr: ConstExprLowering.lower(syntax.high),
      low: null,
      high: null,
    };
  }

  /**
   * Every cast's bounds in a file, `(clamp(0, 100) u8)x`, as written. A
   * cast declares nothing, so 1.3 hands its bounds to 1.4 this way, and 1.4
   * settles them as it settles a declaration's.
   */
  static ofCasts(program: IProgramSyntax): readonly IOverflowBounds[] {
    return ExpressionNodes.ofProgram(program).flatMap((expr) => {
      const bounds =
        expr.kind === "cast"
          ? OverflowBounds.declared(expr.overflowBounds)
          : null;
      return bounds === null ? [] : [bounds];
    });
  }

  /**
   * Both bounds folded where the declaration stands. The same object when
   * both were settled already, so a symbol rebuilt from it keeps its identity
   */
  static settled(
    bounds: IOverflowBounds,
    env: IConstantEnvironment,
  ): IOverflowBounds {
    if (bounds.low !== null && bounds.high !== null) return bounds;
    return {
      ...bounds,
      low: OverflowBounds.bound(bounds.lowExpr, env),
      high: OverflowBounds.bound(bounds.highExpr, env),
    };
  }

  /**
   * Whether two bounds are the same range, by their settled values: two
   * places written `clamp(0, N)` and `clamp(0, 9)` with `N` at 9 agree. A
   * bound with no value matches nothing, and is E0955's to report
   */
  static same(a: IOverflowBounds, b: IOverflowBounds): boolean {
    const values = [a.low, a.high, b.low, b.high].map(OverflowBounds.valueOf);
    if (values.includes(null)) return false;
    return values[0] === values[2] && values[1] === values[3];
  }

  /**
   * Whether every value `inner` admits lies inside `outer`, so a value
   * already narrowed into `inner` needs no narrowing into `outer`
   */
  static within(inner: IOverflowBounds, outer: IOverflowBounds): boolean {
    const a = OverflowBounds.range(inner);
    const b = OverflowBounds.range(outer);
    return a.low >= b.low && a.high <= b.high;
  }

  /**
   * Both bounds' values. Past 2.1 every bound has one: E0955 and E0910
   * reject a bound with none
   */
  /** Whether `value` lies inside the bounds, both included */
  static holds(bounds: IOverflowBounds, value: bigint): boolean {
    const range = OverflowBounds.range(bounds);
    return value >= range.low && value <= range.high;
  }

  static range(bounds: IOverflowBounds): {
    readonly low: bigint;
    readonly high: bigint;
  } {
    const low = OverflowBounds.valueOf(bounds.low);
    const high = OverflowBounds.valueOf(bounds.high);
    invariant(
      low !== null && high !== null,
      "2.1 rejects a bound with no value (E0955, E0910)",
    );
    return { low, high };
  }

  /**
   * Where a bounded place written without an initializer starts: `low`
   * when its bounds exclude 0, and null when they hold 0, which the place's
   * zero already is. Null too for a bound with no value, which is E0955's
   */
  static start(bounds: IOverflowBounds): bigint | null {
    const low = OverflowBounds.valueOf(bounds.low);
    const high = OverflowBounds.valueOf(bounds.high);
    if (low === null || high === null) return null;
    return low <= 0n && high >= 0n ? null : low;
  }

  /** A settled bound's value; null when it has none */
  static valueOf(bound: TSettledBound | null): bigint | null {
    return bound?.kind === "value" ? BigInt(bound.digits) : null;
  }

  private static bound(
    expr: TConstExpr,
    env: IConstantEnvironment,
  ): TSettledBound {
    const result = ConstantEvaluator.evaluate(expr, env);
    return result.kind === "value"
      ? { kind: "value", digits: result.value.toString() }
      : result;
  }
}

export default OverflowBounds;
