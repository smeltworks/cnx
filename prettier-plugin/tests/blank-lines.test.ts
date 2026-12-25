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
    ])("%s", (_where, code, expected) =>
      CnxFormatter.expectLayout(code, expected),
    );
  });
});
