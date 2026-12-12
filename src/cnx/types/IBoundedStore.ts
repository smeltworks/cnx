import type IOperandType from "./IOperandType";
import type TConstResult from "./TConstResult";

/**
 * ADR-044 (#2602): one value a store writes into a bounded place, as 2.1
 * settled it: the place it lands in, bounds included, and the value folded
 * at the place's type
 */
interface IBoundedStore {
  readonly destination: IOperandType;
  readonly folded: TConstResult;
}

export default IBoundedStore;
