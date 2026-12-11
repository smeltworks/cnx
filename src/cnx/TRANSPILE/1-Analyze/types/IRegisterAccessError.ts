/**
 * ADR-004 register access modifiers.
 *
 * Error codes:
 * - E0870: a `wo` register member is read
 * - E0871: an `ro` register member is written
 * - E0872: a register bit is assigned the value its hardware ignores: a zero
 *   on `wo`/`w1s`/`w1c`, every bit 1 on `w0c` (ADR-072 Part 2)
 */
import IBaseAnalysisError from "./IBaseAnalysisError";

interface IRegisterAccessError extends IBaseAnalysisError {}

export default IRegisterAccessError;
