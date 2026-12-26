/**
 * #2774, #2786: a function type's result, or one of its parameters, as C
 * tells function types apart (C11 6.7.6.3p15): with no name and none of a
 * parameter's own qualifiers, and an array parameter as the pointer C adjusts
 * it to (6.7.6.3p7)
 */
interface IFunctionTypePart {
  /**
   * One spelling of the part: two parts spelled alike are one type.
   * `const uint8_t*[8]` for `const uint8_t grid[4][8]` and for
   * `const uint8_t (*rows)[8]` alike
   */
  readonly key: string;
  /**
   * Its type, an array parameter's the pointer to its element:
   * `const uint8_t*`. Null for a declarator cnx reads no type from, a pointer
   * to a function, which only a part spelled alike matches
   */
  readonly type: string | null;
  /**
   * An array parameter's sizes after its first, which its adjusted type
   * keeps: `[8]` of `grid[4][8]`
   */
  readonly rows: ReadonlyArray<number | string>;
  /**
   * An array parameter, or a pointer to an array. Its sizes say what it points
   * to only once its element resolves, since an array typedef's own size is
   * not among them: `const mac_t m[2]` is `const uint8_t (*)[6]`
   */
  readonly isArray: boolean;
  /**
   * A parameter whose own type is const and no pointer, `const mac_t b`. C
   * drops that `const` from the function's type (6.7.6.3p15), except that one
   * on a typedef of an array is its elements' (6.7.3p9)
   */
  readonly isConst: boolean;
  /** `isConst`, for `volatile`: `volatile mac_t b` points to volatile bytes */
  readonly isVolatile: boolean;
  /** A pointer to a function, `void (*done)(void)`; false for a typedef of one */
  readonly isFunctionPointer: boolean;
}

export default IFunctionTypePart;
