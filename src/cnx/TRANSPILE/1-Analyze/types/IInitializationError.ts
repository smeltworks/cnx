import type IReadCause from "../../../types/IReadCause";
/**
 * Initialization analysis error types
 * Used for Rust-style "use before initialization" detection
 */
import IBaseAnalysisError from "./IBaseAnalysisError";
import IDeclarationInfo from "./IDeclarationInfo";

/**
 * Error for using a variable before initialization
 */
interface IInitializationError extends IBaseAnalysisError {
  /** The variable or field that was used before initialization */
  variable: string;
  /** Declaration info for the variable */
  declaration: IDeclarationInfo;
  /** Whether this is a "may be uninitialized" (conditional) or "definitely uninitialized" */
  mayBeUninitialized: boolean;
  /** The rule that decided it: ADR-015's, or ADR-044's for a bounded part */
  adr: "015" | "044";
  /** The read it leads to, and how its site reaches it */
  cause: IReadCause;
}

export default IInitializationError;
