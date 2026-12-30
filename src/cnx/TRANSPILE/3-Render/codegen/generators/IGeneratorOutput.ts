/**
 * Output from every generator function.
 * Contains the generated code and any side effects.
 */
import TGeneratorEffect from "./TGeneratorEffect";
import type IScopeBlockLines from "../types/IScopeBlockLines";

interface IGeneratorOutput {
  /** The generated C code */
  readonly code: string;

  /**
   * ADR-016: a scope block as lines, which the caller writes with the other
   * blocks of the scope, where the scope's last declaration stands. Its
   * `code` is empty. Absent from every other generator's output.
   */
  readonly scopeBlock?: IScopeBlockLines;

  /** Side effects to be processed by the orchestrator */
  readonly effects: readonly TGeneratorEffect[];
}

export default IGeneratorOutput;
