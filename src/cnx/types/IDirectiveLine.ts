/**
 * #2745: one preprocessing directive of a C or C++ file, as `DirectiveLines`
 * reads it: where it sits in the text, and what it says.
 */
interface IDirectiveLine {
  /** Where its `#` is, as an index into the text */
  readonly start: number;
  /**
   * Just past its last character: the index of the newline that ends it, or
   * the text's length. A directive a backslash-newline or a comment carries
   * onto later lines spans them all.
   */
  readonly end: number;
  /** The line its `#` is on, counted from 1 */
  readonly line: number;
  /** Its name (`include`, `define`, `endif`), or "" for a lone `#` */
  readonly name: string;
  /**
   * What follows the name to the end of the directive, with each comment one
   * space and each backslash-newline removed
   */
  readonly rest: string;
}

export default IDirectiveLine;
