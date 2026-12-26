import type IArrayTypedef from "../../types/IArrayTypedef";

/**
 * A C or C++ function's parameter as the place an argument lands in (#2326,
 * #1498): the type it holds, as 2.1 reads it, and an array parameter's sizes
 */
interface IParameterDestination {
  /** The parameter's type, a typedef of a pointer as the pointer it names (#2541) */
  readonly baseType: string;
  /** An array parameter's sizes, outermost first (`[]` is `""`); none for any other */
  readonly dimensions: ReadonlyArray<number | string>;
  /** The typedef that names an array of a struct with no name (#1609) */
  readonly arrayTypedef?: IArrayTypedef;
}

export default IParameterDestination;
