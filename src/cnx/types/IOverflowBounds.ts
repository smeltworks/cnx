import type TConstExpr from "./TConstExpr";
import type TSettledBound from "./TSettledBound";
import type ISourcePosition from "../utils/types/ISourcePosition";

/**
 * ADR-044: the bounds a `clamp(low, high)` or `wrap(low, high)` carries, on
 * the place's declaration, so every file that writes the place narrows by the
 * same bounds. 1.3 lowers each bound as written; 1.4 settles both, as it
 * settles a dimension (#1175), and nothing later folds them again.
 */
interface IOverflowBounds {
  /** Where `(low, high)` is written: the key `IProgram.overflowBoundsAt` reads */
  readonly at: ISourcePosition;
  readonly lowExpr: TConstExpr;
  readonly highExpr: TConstExpr;
  /** Each bound as 1.4 settled it; null on a declaration 1.4 has not settled */
  readonly low: TSettledBound | null;
  readonly high: TSettledBound | null;
}

export default IOverflowBounds;
