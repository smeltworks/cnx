import type ISourceSpan from "../../../types/ISourceSpan";
/**
 * What is wrong with a comment's text (ADR-043): a MISRA C:2012 comment rule
 * it breaks, or text that ends the C comment it becomes
 */
interface ICommentError {
  /** The code it is reported with: the MISRA rule's, or cnx's own */
  code: "MISRA-3.1" | "MISRA-3.2" | "E0983";
  /** Error message */
  message: string;
  /** What to write instead */
  helpText?: string;
  /** Where it is reported; its column is 0-based, like every diagnostic's */
  span: ISourceSpan;
  /** The finding is about the text at its own position, which nothing declares */
  aboutItsPosition?: true;
}

export default ICommentError;
