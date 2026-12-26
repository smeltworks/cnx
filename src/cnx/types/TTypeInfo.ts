/**
 * Type information for variables and expressions
 */
import TOverflowBehavior from "./TOverflowBehavior";

type TTypeInfo = {
  baseType: string;
  bitWidth: number;
  isArray: boolean;
  arrayDimensions?: number[];
  isConst: boolean;
  isEnum?: boolean;
  enumTypeName?: string;
  isBitmap?: boolean;
  bitmapTypeName?: string;
  overflowBehavior?: TOverflowBehavior;
  isString?: boolean;
  stringCapacity?: number;
  isAtomic?: boolean;
  isPointer?: boolean; // Issue #895 Bug B: Track if variable is a pointer (inferred from C function return type)
  isHeaderPointer?: boolean; // #1609: a header's variable whose own type is that pointer, so C's subscript steps it
};

export default TTypeInfo;
