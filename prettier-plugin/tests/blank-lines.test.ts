/**
 * Which blank lines a formatted file has: the author's, and no other.
 */

import CnxFormatter from "./CnxFormatter";

describe("Blank lines", () => {
  describe("appear only where the author left one", () => {
    it.each([
      [
        "with a comma on a line of its own",
        "enum EColor {\n    RED\n    ,\n    GREEN\n}\n",
        "enum EColor {\n    RED,\n    GREEN\n}\n",
      ],
      [
        "below a comment of several lines",
        "u32 x; /* first\n   second */\nu32 y;\n",
        "u32 x; /* first\n   second */\nu32 y;\n",
      ],
      [
        "where code follows a comment of several lines",
        "u32 x; /* first\n   second */ u32 y;\n",
        "u32 x; /* first\n   second */\nu32 y;\n",
      ],
    ])("%s", (_where, code, expected) =>
      CnxFormatter.expectLayout(code, expected),
    );
  });

  describe("stay where the author left one", () => {
    it.each([
      [
        "below a comma on a line of its own",
        "enum EColor {\n    RED\n    ,\n\n\n    GREEN\n}\n",
        "enum EColor {\n    RED,\n\n    GREEN\n}\n",
      ],
      [
        "below a comment of several lines",
        "u32 x; /* first\n   second */\n\n\n\nu32 y;\n",
        "u32 x; /* first\n   second */\n\nu32 y;\n",
      ],
      [
        "between the fields of a struct initializer",
        "Point p <- { x: 1,\n\n\n    y: 2 };\n",
        "Point p <- {\n    x: 1,\n\n    y: 2\n};\n",
      ],
      [
        "between the elements of an array initializer",
        "u8[3] a <- [1, 2,\n\n    3];\n",
        "u8[3] a <- [\n    1,\n    2,\n\n    3\n];\n",
      ],
      [
        "above and below a comment",
        "u8[2] a <- [\n\n    // first\n\n    1,\n\n    // second\n    2\n\n    // more\n];\n",
        "u8[2] a <- [\n\n    // first\n\n    1,\n\n    // second\n    2\n\n    // more\n];\n",
      ],
      [
        "above a comment in the middle of a statement",
        "u32 x <-\n\n    // why\n    5;\n",
        "u32 x <-\n\n    // why\n    5;\n",
      ],
      [
        "above the first of two such comments, and not above the second",
        "u32 x <-\n\n    // one\n    // two\n    5;\n",
        "u32 x <-\n\n    // one\n    // two\n    5;\n",
      ],
      [
        "above a comment that is all a body holds",
        "void f() {\n\n    // nothing yet\n}\n",
        "void f() {\n\n    // nothing yet\n}\n",
      ],
    ])("%s", (_where, code, expected) =>
      CnxFormatter.expectLayout(code, expected),
    );
  });

  describe("go where a line does not start or a bracket holds them", () => {
    it.each([
      [
        "behind an opening bracket, in front of code",
        "u8[2] a <- [\n\n    1, 2];\nvoid f() {\n\n    x <- 1;\n}\n",
        "u8[2] a <- [1, 2];\nvoid f() {\n    x <- 1;\n}\n",
      ],
      [
        "above a closing bracket",
        "u8[2] a <- [1, 2\n\n];\nvoid f() {\n    x <- 1;\n    // more\n\n}\n",
        "u8[2] a <- [1, 2];\nvoid f() {\n    x <- 1;\n    // more\n}\n",
      ],
      [
        "in the middle of a statement",
        "u32 x <-\n\n    max(1,\n\n        2);\n",
        "u32 x <- max(1, 2);\n",
      ],
      [
        "behind a comment that ends a line of the statement",
        "u32 x <- // why\n\n    5;\n",
        "u32 x <- // why\n    5;\n",
      ],
    ])("%s", (_where, code, expected) =>
      CnxFormatter.expectLayout(code, expected),
    );
  });
});
