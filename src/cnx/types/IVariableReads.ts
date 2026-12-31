import type IWrittenName from "./IWrittenName";

/**
 * The names the declaration of one scope variable writes: ADR-030's per-file
 * half for a scope's variables, collected by 1.3 Declare. Each name is held
 * as written. Which declaration it is needs every file's declarations, so
 * 1.4 Resolve decides (`VariableNeeds`).
 */
interface IVariableReads {
  /** The path of the scope that declares the variable */
  readonly scopePath: string;
  /** The variable's name */
  readonly variable: string;
  /**
   * Each name its initializer and its array sizes start from (`N`, `this.N`,
   * `hidden.length`), in source order. Its `at` is where the name is written.
   */
  readonly names: ReadonlyArray<IWrittenName>;
}

export default IVariableReads;
