/**
 * The qualifiers a C type, or the `*` of a pointer, may carry: C's own, and
 * GCC's spellings of `restrict`. One list for every reader of a C type's
 * words, so a qualifier one reader skips is not a type name to another.
 */
const C_TYPE_QUALIFIERS: ReadonlySet<string> = new Set([
  "const",
  "volatile",
  "restrict",
  "__restrict",
  "__restrict__",
]);

export default C_TYPE_QUALIFIERS;
