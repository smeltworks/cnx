/**
 * Where a comment stands: beside the token it was written behind, or on a line
 * of its own, as the author had it.
 */

import CnxFormatter from "./CnxFormatter";

/** A function around the lines of a statement, which is how most are tested. */
function inFunction(...lines: string[]): string {
  return ["void f() {", ...lines.map((line) => `    ${line}`), "}", ""].join(
    "\n",
  );
}

describe("Comments", () => {
  describe("stay on the line of the token they follow", () => {
    it.each([
      ["a string", 'g("a" /* c */);'],
      ["a string that ends a line further down", 'g("a\\\nb" /* c */);'],
    ])("behind %s", (_token, statement) => {
      const code = inFunction(statement);
      return CnxFormatter.expectLayout(code, code);
    });

    it("and leave a list on its line that fits there", () =>
      CnxFormatter.expectLayout(
        "u8[2] pair <- [1 /* one */, 2 /* two */]; /* three */\n",
        "u8[2] pair <- [1 /* one */, 2 /* two */]; /* three */\n",
      ));

    it("and leave the body empty that holds nothing else (#2118)", () =>
      CnxFormatter.expectLayout(
        "void f(u8 mode) { /* NO-OP */ }\nvoid g() {}\n",
        "void f(u8 mode) { /* NO-OP */ }\nvoid g() {}\n",
      ));
  });

  describe("keep a line of their own", () => {
    it.each([
      [
        "in a struct initializer",
        "Point p <- {\n    // left\n    x: 1,\n    /* top */\n    y: 2\n    // more\n};\n",
      ],
      [
        "in an array initializer (#2118)",
        "u8[2] a <- [\n    // first\n    1,\n    /* second */\n    2,\n    // more\n];\n",
      ],
      [
        "between the rows of a table, each of which keeps to its line",
        "u8[2][2] table <- [\n    // even\n    [0, 2],\n    // odd\n    [1, 3]\n];\n",
      ],
      [
        "above an initializer, which is indented with all it holds",
        "u8[2] a <-\n    // both\n    [\n        1,\n        // second\n        2\n    ];\n",
      ],
      [
        "in a list of arguments",
        inFunction("helper(", "    // first", "    1, 2", "    // more", ");"),
      ],
      [
        "between operands",
        "u32 x <- a +\n    // why\n    /* and how */\n    b * c;\n",
      ],
      [
        "above an else",
        inFunction(
          "if (a = 1) {}",
          "// otherwise",
          "else {",
          "    x <- 1;",
          "}",
        ),
      ],
      [
        "between a name and the body",
        "scope Motor\n// why\n{\n    // how\n    u32 x;\n}\n",
      ],
      [
        "in the body of a declaration",
        "enum EColor {\n    // warm\n    RED,\n    // cold\n    BLUE\n    // more\n}\n",
      ],
    ])("%s", (_where, code) => CnxFormatter.expectLayout(code, code));

    it("and give one to the code behind them", () =>
      CnxFormatter.expectLayout(
        "/* one */ u32 x;\n/* two */ /* three */ u32 y;\n",
        "/* one */\nu32 x;\n/* two */\n/* three */\nu32 y;\n",
      ));
  });

  describe("stay one space behind a directive", () => {
    it.each([
      // These four tokens hold the blanks behind the directive
      ["#ifdef FAST // the short path", "#ifdef FAST // the short path"],
      ["#ifndef FAST\t/* one */ /* two */", "#ifndef FAST /* one */ /* two */"],
      ["#else   /// the long path", "#else /// the long path"],
      ["#endif// FAST", "#endif // FAST"],
      // These two do not
      ["#pragma target host   // a board", "#pragma target host // a board"],
      ["#include <a.h>   // the header", "#include <a.h> // the header"],
    ])("%s", (code, expected) =>
      CnxFormatter.expectLayout(`${code}\n`, `${expected}\n`),
    );
  });
});
