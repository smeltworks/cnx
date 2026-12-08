import type IMatrixDeclaration from "./IMatrixDeclaration";
import type IMatrixOccupancy from "./IMatrixOccupancy";

/**
 * #2655: what `coverage:matrix:check` read, from which MatrixCheck decides
 * what fails.
 */
interface IMatrixCheckInput {
  /** docs/error-codes.md's ADR column faults (AdrColumn.faults) */
  readonly columnFaults: readonly string[];
  /** Every fault AdrDeclarationReader found in a table or marker */
  readonly declarationErrors: readonly string[];
  readonly declarations: ReadonlyMap<string, IMatrixDeclaration>;
  readonly positionDeclarations: ReadonlyMap<string, IMatrixDeclaration>;
  readonly occupancy: ReadonlyMap<string, IMatrixOccupancy>;
  /** Whether docs/scope-context-matrix.md differs from the one rendered */
  readonly stale: boolean;
}

export default IMatrixCheckInput;
