/**
 * Output from every generator function.
 * Contains the generated code and any side effects.
 */
import TGeneratorEffect from "./TGeneratorEffect";

interface IGeneratorOutput {
  /** The generated C code */
  readonly code: string;

  /**
   * ADR-016: the functions of a scope block the plan sets apart from its
   * storage, which the caller writes after the storage of every part of the
   * scope. Absent from every other generator's output.
   */
  readonly functions?: string;

  /** Side effects to be processed by the orchestrator */
  readonly effects: readonly TGeneratorEffect[];
}

export default IGeneratorOutput;
