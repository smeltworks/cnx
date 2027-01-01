import type IFunctionPointerSpelling from "./IFunctionPointerSpelling";

/**
 * One reading of a C function-pointer type a place is spelled with (#2886):
 * the function type it takes, the name E0879 and its destination use, and
 * whether the place spelled its pointer inline (`void (*cb)(T)`) rather than
 * through a typedef name. 1.4 settles it once on a header parameter; every
 * later pass reads that answer.
 */
interface IFunctionPointerReading {
  /** The function type the place points to */
  readonly function: IFunctionPointerSpelling;

  /**
   * The name a value position gives the type: the typedef or type spelling,
   * or the pointer spelling for an inline declarator, `void (*)(T)`
   */
  readonly name: string;

  /**
   * Whether the parameter spelled its function pointer inline, a bare
   * `void (*)(T)` whose header `type` is only the function's result
   */
  readonly fromDeclarator: boolean;
}

export default IFunctionPointerReading;
