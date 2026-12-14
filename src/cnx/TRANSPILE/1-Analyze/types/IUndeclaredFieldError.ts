/**
 * A name a cnx struct does not declare, written as one of its fields (#2061).
 *
 * Error code:
 * - E0963: in a struct initializer, or read or written through a `.name`
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface IUndeclaredFieldError extends IBaseAnalysisError {}

export default IUndeclaredFieldError;
