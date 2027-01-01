import type ISourceSpan from "../../types/ISourceSpan";
import ECommentType from "../../types/ECommentType";
import CommentScanner from "../../PARSE/2-Parse/CommentScanner";
import IComment from "../../types/IComment";
import ICommentError from "./types/ICommentError";
import ICommentReading from "./types/ICommentReading";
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

  /** A backslash as every C compiler reads one */
  private static readonly BACKSLASH = "\\";

  /**
   * The two spellings of a backslash. C99 and C++14 read the trigraph as one.
   * A compiler that does not (a GNU mode, C23, C++17) leaves it as text, so a
   * comment that ends a line in it has two readings (`readings`).
   */
  private static readonly BACKSLASHES: readonly string[] = [
    CommentExtractor.BACKSLASH,
    "??/",
  ];

  /** A letter or a digit, which a URI's scheme ends in */
  private static readonly LETTER_OR_DIGIT = /[A-Za-z0-9]/;

  /** A letter, which a URI's scheme starts with */
  private static readonly LETTER = /[A-Za-z]/;

  /** What a URI's scheme is written with (RFC 3986) */
  private static readonly SCHEME_CHARACTER = /[A-Za-z0-9+.-]/;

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
      const readings = CommentExtractor.readings(comment.content);
      for (const reading of readings) this.validateMisra31(comment, reading);
      this.validateMisra32(comment);
      for (const reading of readings) {
        this.validateTerminator(comment, reading);
      }
    }

    return this.errors;
  }

  /** Report `error`, once: two readings of a comment can hold the same mark */
  private report(error: ICommentError): void {
    const reported = this.errors.some(
      (other) =>
        other.code === error.code &&
        other.message === error.message &&
        other.span.line === error.span.line &&
        other.span.column === error.span.column,
    );
    if (!reported) this.errors.push(error);
  }

  /**
   * The ways C reads `content`. There is one where no line ends in the
   * trigraph. Where one does, a compiler that reads trigraphs joins the lines
   * and one that does not reads the text as written, and a mark in either
   * reading is a mark.
   */
  private static readings(content: string): ICommentReading[] {
    const joined = CommentExtractor.keptOffsets(
      content,
      CommentExtractor.BACKSLASHES,
    );
    const trigraphAsText = CommentExtractor.keptOffsets(content, [
      CommentExtractor.BACKSLASH,
    ]);
    // Reading the trigraph as a backslash drops more, or the same
    const offsetsOfEach =
      joined.length === trigraphAsText.length
        ? [joined]
        : [joined, trigraphAsText];
    return offsetsOfEach.map((offsets) => ({
      text: offsets.map((offset) => content[offset]).join(""),
      offsets,
    }));
  }

  /**
   * The line splice that starts at `at` in `text`, when one does: a backslash,
   * in one of the spellings of `backslashes`, with nothing but skipped blanks
   * between it and the end of its line.
   */
  private static spliceAt(
    text: string,
    at: number,
    backslashes: readonly string[],
  ): ILineSplice | undefined {
    const spelling = backslashes.find((backslash) =>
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
      const splice = CommentExtractor.spliceAt(
        text,
        at,
        CommentExtractor.BACKSLASHES,
      );
      if (splice !== undefined) return splice;
    }
    return undefined;
  }

  /**
   * The offsets of the characters of `text` that C keeps: all of them but its
   * line splices, for a compiler that reads a backslash in `backslashes`. What
   * C reads is those characters, in this order.
   */
  private static keptOffsets(
    text: string,
    backslashes: readonly string[],
  ): number[] {
    const kept: number[] = [];
    let at = 0;
    while (at < text.length) {
      const splice = CommentExtractor.spliceAt(text, at, backslashes);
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
   * Exception: a URI, a scheme and :// behind it, is allowed per Amendment 4
   *
   */
  private validateMisra31(comment: IComment, reading: ICommentReading): void {
    const read = reading.text;

    // The `*` that closes a block comment makes a `/*` with a `/` before it
    const closed = comment.type === ECommentType.Block ? `${read}*` : read;
    const nestedBlockStart = closed.indexOf("/*");
    if (nestedBlockStart !== -1) {
      this.report({
        code: "MISRA-3.1",
        message:
          "Nested comment marker '/*' found inside comment (MISRA C:2012 Rule 3.1)",
        span: CommentExtractor.markerAt(
          comment,
          reading.offsets[nestedBlockStart],
        ),
      });
    }

    // Only the first `//` that no URI holds is reported
    let slashSlash = read.indexOf("//");
    while (slashSlash !== -1 && CommentExtractor.isInUri(read, slashSlash)) {
      slashSlash = read.indexOf("//", slashSlash + 2);
    }
    if (slashSlash === -1) return;

    this.report({
      code: "MISRA-3.1",
      message:
        "Nested comment marker '//' found inside comment (MISRA C:2012 Rule 3.1)",
      span: CommentExtractor.markerAt(comment, reading.offsets[slashSlash]),
    });
  }

  /**
   * Whether the `//` at `slashSlash` is a URI's: a scheme and a colon stand
   * right before it. A scheme starts with a letter and goes on in letters,
   * digits, `+`, `-` and `.` (RFC 3986). It ends in a letter or a digit here,
   * which is also all that the MISRA checker takes for one.
   */
  private static isInUri(read: string, slashSlash: number): boolean {
    if (read[slashSlash - 1] !== ":") return false;

    let at = slashSlash - 2;
    if (at < 0 || !CommentExtractor.LETTER_OR_DIGIT.test(read[at])) {
      return false;
    }
    while (at >= 0 && CommentExtractor.SCHEME_CHARACTER.test(read[at])) {
      if (CommentExtractor.LETTER.test(read[at])) return true;
      at -= 1;
    }
    return false;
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

    this.report({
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
    reading: ICommentReading,
  ): void {
    if (comment.type !== ECommentType.Block) return;

    const terminator = reading.text.indexOf(CommentExtractor.TERMINATOR);
    if (terminator === -1) return;

    this.report({
      code: "E0983",
      message:
        "A line splice joins '*' and '/', which ends the comment early in C",
      helpText:
        "C joins a line that ends in a backslash to the line below before it reads the comment, and ends the comment at the `*/` that makes; what follows would be compiled as code. Take out the backslash.",
      span: CommentExtractor.markerAt(comment, reading.offsets[terminator]),
      aboutItsPosition: true,
    });
  }
}

export default CommentExtractor;
