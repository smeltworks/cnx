import type IMatrixDeclaration from "./IMatrixDeclaration";
import type IMatrixOccupancy from "./IMatrixOccupancy";

/**
 * #2655: what the scope-context matrix gate reads from the repository
 * (MatrixCheck.read): docs/error-codes.md's ADR column, every ADR's tables
 * and markers, and the fixtures' occupancy.
 */
interface IMatrixGateRead {
  /** docs/error-codes.md's ADR column faults (AdrColumn.faults) */
  readonly columnFaults: readonly string[];
  /** Every fault AdrDeclarationReader found in a table or marker */
  readonly declarationErrors: readonly string[];
  readonly declarations: ReadonlyMap<string, IMatrixDeclaration>;
  readonly positionDeclarations: ReadonlyMap<string, IMatrixDeclaration>;
  readonly occupancy: ReadonlyMap<string, IMatrixOccupancy>;
}

export default IMatrixGateRead;
