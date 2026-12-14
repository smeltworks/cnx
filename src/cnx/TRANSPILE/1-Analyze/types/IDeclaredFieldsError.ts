/**
 * A struct's declared fields against the places that name or give them.
 *
 * Error codes:
 * - E0963: a name it does not declare, in a struct initializer, or read or
 *   written through a `.name` (#2061)
 * - E0965: a struct initializer that leaves a field out (ADR-015)
 * - E0966: a read-only struct declared with no initializer (ADR-015)
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface IDeclaredFieldsError extends IBaseAnalysisError {}

export default IDeclaredFieldsError;
