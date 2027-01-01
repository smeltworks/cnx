/**
 * A comment's text as a C compiler reads it: without its line splices
 */
interface ICommentReading {
  /** The characters C reads, in order */
  text: string;
  /** Where each of those characters is written in the comment's content */
  offsets: readonly number[];
}

export default ICommentReading;
