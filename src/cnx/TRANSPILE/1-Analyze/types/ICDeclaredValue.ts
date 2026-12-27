/** What C declares a value as: `const uint8_t*`, or `uint8_t` in rows of 8 */
interface ICDeclaredValue {
  /** Its type as a header spells it, an array's its element's */
  readonly type: string;
  /** The dimensions of an array, the array typedefs of its type among them */
  readonly dimensions: ReadonlyArray<number | string>;
}

export default ICDeclaredValue;
