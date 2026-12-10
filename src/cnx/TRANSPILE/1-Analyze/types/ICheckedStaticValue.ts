import type IStaticValue from "./IStaticValue";
import type TSettledConst from "../../../types/TSettledConst";

/**
 * One value 2.1 checks in a static-storage initializer, settled once
 * (`StaticInitializers.checked`)
 */
interface ICheckedStaticValue {
  readonly value: IStaticValue;
  /** What the evaluator settles it to, or null where it has no answer */
  readonly settled: TSettledConst | null;
  /**
   * Whether it is in the arm of a conditional that a condition cnx knows
   * does not select, so the initializer does not take its value from it
   */
  readonly unselected: boolean;
}

export default ICheckedStaticValue;
