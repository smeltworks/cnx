/**
 * ADR-046 (#2559): C's null pointer is written `C_NULL`.
 *
 * Error codes:
 * - E0949: `NULL` is written; cnx spells it `C_NULL`
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface INullSpellingError extends IBaseAnalysisError {}

export default INullSpellingError;
