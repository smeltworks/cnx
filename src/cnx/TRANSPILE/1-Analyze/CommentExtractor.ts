import type ISourceSpan from "../../types/ISourceSpan";
import ECommentType from "../../types/ECommentType";
import CommentScanner from "../../PARSE/2-Parse/CommentScanner";
import IComment from "../../types/IComment";
import ICommentError from "./types/ICommentError";
import ILineSplice from "./types/ILineSplice";

/**
 * Validates comments against MISRA C:2012 Rules 3.1 and 3.2, and against the
 * C comment each becomes (ADR-043).
 *
 * A comment's text is checked as C reads it, which is not always as it is
 * written: C joins a line that ends in a backslash to the line below before
 * it looks for a comment's marks, so a `*` and a `/` on two lines can end a
 * block comment.
 *
 * #1322: the extraction half is `CommentScanner`, in the parser. This is the
 * rejection half, and a rejection is 2.1's to author. The split is what lets
 * codegen read comments -- which it must, to re-attach them -- without
 * importing an analyzer.
 *
 * #1445: it takes the comments rather than the token stream they came off.
 * Scanning was 2.1 re-deriving a fact about the PARSE, which is what the
 * lifetime axis forbids -- so 1.2 now carries them on `IParsedFile` and this
 * class names no parse type at all. `CommentScanner` remains imported for
 * `markerLength`, a pure function of the comment kind; the confinement rule is
 * direct rather than reachable, because its claim is about what a pass's
 * source NAMES.
 */
class CommentExtractor {
  /**
   * What gcc skips between a backslash and the end of its line, which it then
   * joins to the next one. No other blank is skipped, a no-break space for one.
   */
  private static readonly SKIPPED_BLANKS: ReadonlySet<string> = new Set([
    " ",
    "\t",
    "\v",
    "\f",
    "\0",
  ]);

  /**
   * The two spellings of a backslash. C99 and C++14 read the trigraph as one.
   * A compiler that does not leaves it as text, so rejecting it everywhere
   * costs a comment three characters and nothing else.
   */
  private static readonly BACKSLASHES: readonly string[] = ["\\", "??/"];

  /** What ends a line, behind a backslash and its skipped blanks */
  private static readonly LINE_ENDS: readonly string[] = ["\r\n", "\n", "\r"];

  /** What ends a C block comment, wherever C reads it in the comment's text */
  private static readonly TERMINATOR = "*/";

  private readonly comments: readonly IComment[];

  private errors: ICommentError[] = [];

  constructor(comments: readonly IComment[]) {
    this.comments = comments;
  }

  /**
   * Validate all comments against MISRA C:2012 Rules 3.1 and 3.2, and against
   * the C comment each becomes
   */
  validate(): ICommentError[] {
    this.errors = [];

    for (const comment of this.comments) {
      // Once per comment: each search for a mark reads the text as C reads it
      const kept = CommentExtractor.keptOffsets(comment.content);
      const read = kept.map((offset) => comment.content[offset]).join("");
      this.validateMisra31(comment, read, kept);
      this.validateMisra32(comment);
      this.validateTerminator(comment, read, kept);
    }

    return this.errors;
  }

  /**
   * The line splice that starts at `at` in `text`, when one does: a backslash
   * with nothing but skipped blanks between it and the end of its line.
   */
  private static spliceAt(text: string, at: number): ILineSplice | undefined {
    const spelling = CommentExtractor.BACKSLASHES.find((backslash) =>
      text.startsWith(backslash, at),
    );
    if (spelling === undefined) return undefined;

    let end = at + spelling.length;
    while (CommentExtractor.SKIPPED_BLANKS.has(text[end])) end += 1;
    const lineEnd = CommentExtractor.LINE_ENDS.find((ending) =>
      text.startsWith(ending, end),
    );
    if (lineEnd === undefined) return undefined;
    return { spelling, nextLine: end + lineEnd.length };
  }

  /** The first line splice in `text`, when it has one */
  private static firstSplice(text: string): ILineSplice | undefined {
    for (let at = 0; at < text.length; at += 1) {
      const splice = CommentExtractor.spliceAt(text, at);
      if (splice !== undefined) return splice;
    }
    return undefined;
  }

  /**
   * The offsets of the characters of `text` that C keeps: all of them but its
   * line splices. What C reads is those characters, in this order.
   */
  private static keptOffsets(text: string): number[] {
    const kept: number[] = [];
    let at = 0;
    while (at < text.length) {
      const splice = CommentExtractor.spliceAt(text, at);
      if (splice === undefined) {
        kept.push(at);
        at += 1;
      } else {
        at = splice.nextLine;
      }
    }
    return kept;
  }

  /**
   * MISRA C:2012 Rule 3.1: No nested comment markers
   * The character sequences /* and // shall not appear within a comment.
   * Exception: :// (URI pattern) is allowed per Amendment 4
   *
   * `read` is the comment's text as C reads it, and `kept` says where each of
   * its characters is written.
   */
  private validateMisra31(
    comment: IComment,
    read: string,
    kept: readonly number[],
  ): void {
    // Check for nested /* (not part of a URI)
    const nestedBlockStart = read.indexOf("/*");
    if (nestedBlockStart !== -1) {
      this.errors.push({
        code: "MISRA-3.1",
        message:
          "Nested comment marker '/*' found inside comment (MISRA C:2012 Rule 3.1)",
        span: CommentExtractor.markerAt(comment, kept[nestedBlockStart]),
      });
    }

    // Check for nested // (not part of a URI like ://)
    // Find all // occurrences and check if preceded by :
    let searchStart = 0;
    while (true) {
      const slashSlash = read.indexOf("//", searchStart);
      if (slashSlash === -1) break;

      // Check if this is part of a URI (preceded by :)
      const isUri = slashSlash > 0 && read[slashSlash - 1] === ":";

      if (!isUri) {
        this.errors.push({
          code: "MISRA-3.1",
          message:
            "Nested comment marker '//' found inside comment (MISRA C:2012 Rule 3.1)",
          span: CommentExtractor.markerAt(comment, kept[slashSlash]),
        });
        break; // Only report first occurrence
      }

      searchStart = slashSlash + 2;
    }
  }

  /**
   * The two-character marker whose first character is written `offset`
   * characters into a comment's content, on the line of a block comment it
   * stands in
   */
  private static markerAt(comment: IComment, offset: number): ISourceSpan {
    const before = comment.content.slice(0, offset);
    const lineBreak = before.lastIndexOf("\n");
    const line = comment.line + before.split("\n").length - 1;
    const column =
      lineBreak === -1
        ? comment.column + CommentScanner.markerLength(comment.type) + offset
        : offset - lineBreak - 1;
    return {
      line,
      column,
      endLine: line,
      endColumn: column + 2,
    };
  }

  /**
   * MISRA C:2012 Rule 3.2: No line-splice in line comments
   * A line comment that ends in a backslash, in either spelling and with or
   * without skipped blanks behind it, takes the line below into itself.
   */
  private validateMisra32(comment: IComment): void {
    // Only applies to line comments (// and ///)
    if (comment.type === ECommentType.Block) return;

    // A line comment is one line, so the one line end is its own
    const splice = CommentExtractor.firstSplice(`${comment.raw}\n`);
    if (splice === undefined) return;

    this.errors.push({
      code: "MISRA-3.2",
      message: `Line comment ends with '${splice.spelling}' which causes line-splice (MISRA C:2012 Rule 3.2)`,
      span: {
        line: comment.line,
        column: comment.column,
        endLine: comment.line,
        endColumn: comment.column + comment.raw.length,
      },
    });
  }

  /**
   * E0983 (ADR-043): C reads the terminator inside a block comment's text. A
   * cnx block comment ends at the first one written, so the one C reads is
   * made by a line splice: a `*` that ends a line behind a backslash, and a
   * `/` that starts the line below. C ends the comment there and compiles
   * what follows it.
   */
  private validateTerminator(
    comment: IComment,
    read: string,
    kept: readonly number[],
  ): void {
    if (comment.type !== ECommentType.Block) return;

    const terminator = read.indexOf(CommentExtractor.TERMINATOR);
    if (terminator === -1) return;

    this.errors.push({
      code: "E0983",
      message:
        "A line splice joins '*' and '/', which ends the comment early in C",
      helpText:
        "C joins a line that ends in a backslash to the line below before it reads the comment, and ends the comment at the `*/` that makes; what follows would be compiled as code. Take out the backslash.",
      span: CommentExtractor.markerAt(comment, kept[terminator]),
      aboutItsPosition: true,
    });
  }
}

export default CommentExtractor;
