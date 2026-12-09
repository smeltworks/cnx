/**
 * A declared type whose own shape is invalid.
 *
 * Error codes:
 * - E0893: a bitmap's field widths do not add up to its size (ADR-034)
 * - E0894: an enum member's value is negative (ADR-017)
 * - E0950: a bitmap field is typed by what is not a cnx enum (ADR-034)
 * - E0951: a bitmap field's enum has a value the field cannot hold (ADR-034)
 * - E0953: a bitmap names one field more than once (ADR-034)
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface ITypeDeclarationError extends IBaseAnalysisError {}

export default ITypeDeclarationError;
