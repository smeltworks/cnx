/** ADR-014: a type a struct initializer gives a value to that is not a struct (E0358) */
interface INonStructTarget {
  readonly typeName: string;
  /** A bitmap, whose value is its backing integer (ADR-034) */
  readonly isBitmap: boolean;
  /** An opaque handle, whose struct no header defines (ADR-030) */
  readonly isOpaqueHandle: boolean;
}

export default INonStructTarget;
