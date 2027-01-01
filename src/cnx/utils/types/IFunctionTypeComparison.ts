import type IFunctionPartComparison from "./IFunctionPartComparison";
import type TTypeMatch from "./TTypeMatch";

/** Two function types compared by C type identity (`CTypeIdentity`) */
interface IFunctionTypeComparison {
  /** Whether the two are one type: the answer of every part, combined */
  readonly match: TTypeMatch;
  /**
   * The results, then each parameter with the other type's at its position;
   * null where the two declare different numbers of parameters, and no
   * parameter has another to stand beside
   */
  readonly parts: ReadonlyArray<IFunctionPartComparison> | null;
}

export default IFunctionTypeComparison;
