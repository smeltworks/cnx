/**
 * #2541: a C type as C reads it, with no typedef of a pointer left in it:
 * `bytes_t` is `uint8_t*`, and `const_bytes_t` (`typedef const uint8_t*
 * const_bytes_t`) is `uint8_t*` with `isConst`.
 */
interface ITypeAsRead {
  /** The type, spelled as a parameter of it would be: `Point*` */
  readonly type: string;

  /**
   * Whether the innermost pointee is const, as a parameter's `isConst` is:
   * `const_bytes_t*` is `uint8_t**` pointing at last to a const `uint8_t`
   */
  readonly isConst: boolean;
}

export default ITypeAsRead;
