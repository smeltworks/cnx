/**
 * ADR-014 struct initializers.
 *
 * Error codes:
 * - E0357: an inferred initializer in a position that supplies no type
 * - E0358: an initializer where the position's type is not a struct
 * - E0964: one field written twice in one initializer
 * - E0968: a value of a struct type with no name, which no place whose type
 *   has a name encloses
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface IStructLiteralError extends IBaseAnalysisError {}

export default IStructLiteralError;
