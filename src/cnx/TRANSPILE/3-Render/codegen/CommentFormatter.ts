import ECommentType from "../../../types/ECommentType";
import IComment from "../../../types/IComment";

/**
 * Formats comments for C output (ADR-043)
 *
 * - Line comments: kept as `//`
 * - Doc comments: kept as `///`, which Doxygen reads as documentation
 * - Block comments: kept as block comments
 *
 * A `//` or `///` comment is written as it stands in the source. C ends it at
 * the end of its line, so nothing in its text ends it early.
 */
class CommentFormatter {
  /**
   * Format a single comment for C output
   * @param comment The comment to format
   * @param indent Indentation string (spaces)
   * @returns Formatted comment string
   */
  format(comment: IComment, indent: string = ""): string {
    return comment.type === ECommentType.Block
      ? this.formatBlockComment(comment, indent)
      : `${indent}${comment.raw}`;
  }

  /**
   * Format leading comments (comments that appear before code)
   * @param comments Array of comments
   * @param indent Indentation string
   * @returns Array of formatted comment strings
   */
  formatLeadingComments(comments: IComment[], indent: string = ""): string[] {
    return comments.map((comment) => this.format(comment, indent));
  }

  /**
   * Format a block comment preserving internal structure
   */
  private formatBlockComment(comment: IComment, indent: string): string {
    const content = comment.content;

    // Single-line block comment
    if (!content.includes("\n")) {
      return `${indent}/*${content}*/`;
    }

    // Multi-line block comment - preserve structure
    const lines = content.split("\n");
    const result: string[] = [];
    result.push(`${indent}/*${lines[0]}`);

    for (let i = 1; i < lines.length - 1; i++) {
      result.push(`${indent}${lines[i]}`);
    }

    if (lines.length > 1) {
      result.push(`${indent}${lines.at(-1)}*/`);
    }

    return result.join("\n");
  }
}

export default CommentFormatter;
