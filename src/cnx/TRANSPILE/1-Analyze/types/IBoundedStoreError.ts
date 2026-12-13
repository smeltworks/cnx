import IBaseAnalysisError from "./IBaseAnalysisError";

/**
 * ADR-044 stores into a bounded place.
 *
 * Error codes:
 * - E0868: a value known at compile time outside the place's bounds (#2602)
 */
interface IBoundedStoreError extends IBaseAnalysisError {}

export default IBoundedStoreError;
