/**
 * What the place a value stands in says about it (#1322, #1991): a
 * declaration's type, the field it initializes, the parameter it is passed to,
 * an assignment's target or the enclosing function's return type.
 */
interface IValuePosition {
  /**
   * The type's spelling, as written wherever it writes each of the sizes
   * below; where a C header's array typedef hides them (`Buf`), the spelling
   * of the element 2.1 settled (`u8`). Null when the position cannot name one
   */
  readonly typeText: string | null;
  /**
   * Whether the position takes a whole array, as the type 2.1 settled for
   * its site says (#1754 review) -- a C array typedef's too
   */
  readonly isArray: boolean;
  /**
   * The sizes a whole array here is counted against, leading first (ADR-035,
   * E0866): a declaration's, a return type's, an assignment target's, a
   * field's or a parameter's, as 2.1 settled them once. A size that does not
   * fold is its C spelling, and an inferred one `""`. Empty wherever no array
   * is taken.
   */
  readonly dimensions: ReadonlyArray<number | string>;
  /** A declaration, whose whole-array initializer ADR-035's rule checks */
  readonly isDeclaration: boolean;
  /**
   * How many array initializers stand between the value and the position:
   * 0 outside a list, 1 for an element, 2 for an element of a row
   */
  readonly listDepth: number;
  /** False where nothing establishes a type, as under a subscript (E0357) */
  readonly supplied: boolean;
}

export default IValuePosition;
