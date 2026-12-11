/**
 * ADR-044 overflow modifiers.
 *
 * Error codes:
 * - E0955: a `clamp` or `wrap` on a type that is not an integer (#1988)
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface IOverflowModifierError extends IBaseAnalysisError {}

export default IOverflowModifierError;
