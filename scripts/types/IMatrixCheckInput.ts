import type IMatrixGateRead from "./IMatrixGateRead";

/**
 * #2655: what `coverage:matrix:check` read, from which MatrixCheck decides
 * what fails.
 */
interface IMatrixCheckInput extends IMatrixGateRead {
  /** Whether docs/scope-context-matrix.md differs from the one rendered */
  readonly stale: boolean;
}

export default IMatrixCheckInput;
