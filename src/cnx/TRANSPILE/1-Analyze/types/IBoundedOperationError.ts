import type IBaseAnalysisError from "./IBaseAnalysisError";

/**
 * ADR-044 operations over operands of the same bounds.
 *
 * Error codes:
 * - E0910: arithmetic known at compile time one link of which leaves its
 *   operands' bounds, which a clamp or a wrap would change (#2602)
 */
interface IBoundedOperationError extends IBaseAnalysisError {}

export default IBoundedOperationError;
