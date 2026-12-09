import type TExpression from "../../../types/syntax/TExpression";

/** A read-only bitmap whose value is its initializer's (ADR-034) */
interface IBitmapConstant {
  /** The bitmap's C name */
  readonly bitmap: string;
  readonly initializer: TExpression;
}

export default IBitmapConstant;
