import type TType from "./TType";

/**
 * A type as the array it is: the element, and the dimensions taken around
 * it. Through a C header's array typedef, the typedef's element, with the
 * typedef's dimensions after any written ones (`HeaderReading.arrayOf`).
 */
interface IArrayShape {
  readonly type: TType;
  readonly dimensions: ReadonlyArray<number | string>;
}

export default IArrayShape;
