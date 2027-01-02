import type IParameterSyntax from "../../../types/syntax/IParameterSyntax";
import type IFilePlan from "../../2-Plan/types/IFilePlan";
import type IAssignmentSyntax from "../../../types/syntax/IAssignmentSyntax";
import type TExpression from "../../../types/syntax/TExpression";
import type TTypeSyntax from "../../../types/syntax/TTypeSyntax";
import type TAtomicReadSite from "../../2-Plan/types/TAtomicReadSite";

/**
 * #1991: one render of one file -- the plan 2.3 renders from, and what of it
 * 2.3 has rendered so far, checked against the plan once it is done. Made by
 * `render` and dropped when it returns, so nothing outlives the file.
 */
interface IRenderLedger {
  readonly plan: IFilePlan;
  readonly types: Set<TTypeSyntax>;
  readonly comparisons: Set<TExpression>;
  readonly casts: Set<TExpression>;
  readonly minimums: Set<TExpression>;
  readonly complementCasts: Set<TExpression>;
  readonly bitmapClamps: Set<TExpression>;
  readonly boundedStores: Set<TExpression>;
  readonly boundedArrayStores: Set<TExpression>;
  readonly entryLocals: Set<IParameterSyntax>;
  readonly compoundBitmapClamps: Set<IAssignmentSyntax>;
  readonly wholeBitmapOperations: Set<TExpression>;
  readonly wholeBitmapCompounds: Set<IAssignmentSyntax>;
  readonly structInitializers: Set<TExpression>;
  readonly lazyOperands: Set<TExpression>;
  readonly lazyTernaries: Set<TExpression>;
  readonly narrowings: Set<TExpression>;
  readonly overflowChains: Set<TExpression>;
  readonly overflowNegations: Set<TExpression>;
  readonly boundedNegations: Set<TExpression>;
  readonly floatBitWrites: Set<TExpression>;
  readonly compoundOverflows: Set<IAssignmentSyntax>;
  readonly boundedCompounds: Set<IAssignmentSyntax>;
  readonly boundedPartialWrites: Set<IAssignmentSyntax>;
  readonly bitmapFieldWrites: Set<IAssignmentSyntax>;
  readonly atomicForms: Set<IAssignmentSyntax>;
  readonly atomicLoads: Set<TAtomicReadSite>;
  /** The atomic load helpers written after the enum each follows (#1414) */
  readonly atomicLoadHelpers: Set<string>;
  /** ADR-029: each value written as the forwarding function 2.2 planned for it */
  readonly functionForwarders: Set<TExpression>;
  /** ADR-029: each name written in the cast 2.2 planned to pick its function */
  readonly overloadPicks: Set<TExpression>;
}

export default IRenderLedger;
