/**
 * A place whose type no value has.
 *
 * Error codes:
 * - E0962: a variable, a struct field or an array element typed `void`, or
 *   by a C header's function type
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface IValueTypeError extends IBaseAnalysisError {}

export default IValueTypeError;
