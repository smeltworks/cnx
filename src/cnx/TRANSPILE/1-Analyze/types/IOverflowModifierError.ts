/**
 * ADR-044 overflow modifiers.
 *
 * Error codes:
 * - E0954: a bounded `clamp` or `wrap` whose bounds are invalid for its
 *   type: low above high, a bound the type cannot hold, or the type's own
 *   limits (#2602)
 * - E0910: a bound whose arithmetic would clamp or wrap at compile time
 *   (#2602)
 * - E0955: a `clamp` or `wrap` on a type that is not an integer (#1988), or
 *   a bound that is not a value fixed at compile time (#2602)
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface IOverflowModifierError extends IBaseAnalysisError {}

export default IOverflowModifierError;
