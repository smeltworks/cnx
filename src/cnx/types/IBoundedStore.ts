import type IOperandType from "./IOperandType";
import type ISourceSite from "./ISourceSite";
import type TIntegerResult from "./TIntegerResult";

/**
 * ADR-044 (#2602): one value a store writes into a bounded place, as 2.1
 * settled it: the place it lands in, bounds included, the value folded at
 * the place's type, and the declaration a diagnostic about it is about
 */
interface IBoundedStore {
  readonly destination: IOperandType;
  readonly folded: TIntegerResult;
  /**
   * The place's declaration: the variable or member a store writes, or the
   * function whose parameter an argument lands in; undefined where the
   * store is at the declaration itself
   */
  readonly declaredAt: ISourceSite | undefined;
}

export default IBoundedStore;
