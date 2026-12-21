/**
 * #1498: a value whose type no conversion takes to the type of the place it
 * lands in.
 *
 * Error codes:
 * - E0978: a function where no callback type goes, a value that is not a
 *   function where a callback type goes, a whole array where one value goes,
 *   or a cast of a function, an array or a string to a number, or of
 *   anything to a string (ADR-024, ADR-029)
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface ITypeAssignmentError extends IBaseAnalysisError {}

export default ITypeAssignmentError;
