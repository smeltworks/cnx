import type ICodeGenSymbols from "./ICodeGenSymbols";
import type IEvaluations from "./IEvaluations";
import type IForeignSymbolLookup from "./IForeignSymbolLookup";
import type IProgram from "./IProgram";

/**
 * Everything the operand typer reads (#1668). 2.1's `IAnalysisContext` and
 * 2.2's `TranspileState.typingContext()` both satisfy it, so the two passes
 * type an operand from the same facts.
 */
interface ITypingContext {
  readonly sourceFile: string;
  /** This file's symbol view */
  readonly symbols: ICodeGenSymbols;
  /** 1.4's artifact, including the lexical frames and the run's target */
  readonly program: IProgram;
  readonly symbolTable: IForeignSymbolLookup;
  /**
   * 2.1's evaluations for this file (#1754): the type every operation runs
   * at, decided once. Null where 2.1 has not decided them, and typing an
   * operation then throws; the walk that places every value types with
   * evaluations of its own, which decide an operation it reads.
   */
  readonly evaluations: IEvaluations | null;
}

export default ITypingContext;
