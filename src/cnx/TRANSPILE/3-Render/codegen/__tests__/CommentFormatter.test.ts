/**
 * Unit tests for CommentFormatter
 * ADR-043: how a comment is written to C
 */
import { describe, it, expect } from "vitest";
import CommentFormatter from "../CommentFormatter";
import CnxSourceParser from "../../../../PARSE/2-Parse/CnxSourceParser";
import IComment from "../../../../types/IComment";

/** The comments of a source, as 1.2 reads them */
const commentsOf = (source: string): IComment[] => [
  ...CnxSourceParser.parse(`${source}\nu8 a <- 1;\n`).comments,
];

describe("CommentFormatter", () => {
  const formatter = new CommentFormatter();

  describe("format", () => {
    it.each([
      ["// a line comment", "// a line comment"],
      ["//no blank", "//no blank"],
      ["/// a doc comment", "/// a doc comment"],
      ["///", "///"],
      ["///   blanks kept  ", "///   blanks kept  "],
      ["/* a block comment */", "/* a block comment */"],
      ["/**/", "/**/"],
    ])("should write %j as it stands", (source, written) => {
      const [comment] = commentsOf(source);

      expect(formatter.format(comment)).toBe(written);
    });

    it.each([
      "/// ends early */ here",
      "/// */ int evil(void){return 42;} :://",
      "/// a no-break space behind a backslash \\\u00a0",
    ])("should keep a doc comment one line comment: %j", (source) => {
      const [comment] = commentsOf(source);

      expect(formatter.format(comment)).toBe(source);
    });

    it("should indent a line, a doc and a block comment", () => {
      const comments = commentsOf("// one\n/// two\n/* three */");

      expect(
        comments.map((comment) => formatter.format(comment, "    ")),
      ).toEqual(["    // one", "    /// two", "    /* three */"]);
    });

    it("should keep the lines of a block comment", () => {
      const [comment] = commentsOf("/* first\n * second\n */");

      expect(formatter.format(comment, "  ")).toBe(
        "  /* first\n   * second\n   */",
      );
    });
  });

  describe("formatLeadingComments", () => {
    it("should return nothing for no comments", () => {
      expect(formatter.formatLeadingComments([])).toEqual([]);
    });

    it("should write each comment on its own line, in order", () => {
      const comments = commentsOf(
        "/// first of a group\n/// second of a group\n// a line\n/* a block */\n/// alone",
      );

      expect(formatter.formatLeadingComments(comments, "  ")).toEqual([
        "  /// first of a group",
        "  /// second of a group",
        "  // a line",
        "  /* a block */",
        "  /// alone",
      ]);
    });
  });
});
