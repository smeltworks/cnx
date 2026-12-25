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
      ["the colon of a field", "Point p <- { x: /* mm */ 1 };"],
    ])("behind %s", (_token, statement) => {
      const code = inFunction(statement);
      return CnxFormatter.expectLayout(code, code);
    });

    it("and leave a list on its line that fits there", () =>
      CnxFormatter.expectLayout(
        "u8[2] pair <- [1 /* one */, 2 /* two */]; /* three */\n",
        "u8[2] pair <- [1 /* one */, 2 /* two */]; /* three */\n",
      ));

    it("and leave it there behind its opening bracket too", async () => {
      const formatted = await CnxFormatter.format(
        "u8[2] pair <- [ /* both */ 1, 2];\n",
      );
      expect(formatted.trimEnd()).not.toContain("\n");
    });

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
        "at the end of an initializer that fits a line without them",
        "u8[2] a <- [\n    1,\n    2\n    // more\n];\n",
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
      // A block comment alone would fit beside the code before it
      [
        "between operands, as a block comment",
        "u32 x <- a +\n    /* the offset */\n    b;\n",
      ],
      [
        "between arguments, as a block comment",
        inFunction("helper(1,", "    /* the other */", "    2);"),
      ],
      [
        "above an else, as a block comment",
        inFunction("if (a = 1) {}", "/* otherwise */", "else {}"),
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
      ["below the last declaration", "u32 x;\n\n// more\n/* and more */\n"],
      ["in a file that has no code", "// nothing\n/* at all */\n"],
    ])("%s", (_where, code) => CnxFormatter.expectLayout(code, code));

    it("and give one to the code behind them", () =>
      CnxFormatter.expectLayout(
        "/* one */ u32 x;\n/* two */ /* three */ u32 y;\n",
        "/* one */\nu32 x;\n/* two */\n/* three */\nu32 y;\n",
      ));
  });

  describe("that run to the end of their line end it", () => {
    it.each([
      [
        "between the parameters and the body",
        "u32 scale(u32 raw) // counts\n{ // to millivolts\n    return raw;\n}\n",
      ],
      [
        "between a name and an empty body",
        "scope Motor // one\n{ // two\n} // three\n",
      ],
      ["behind an arrow", "u32 x <- // why\n    5; // what\n"],
      ["when it documents", "u32 x <- /// why\n    5; /// what\n"],
      ["behind a block comment", "u32 x <- 1 /* one */ // two\n    + 2;\n"],
      [
        "in front of a block comment",
        "u32 x <- // default\n    10 /* ms */; // what\n",
      ],
      [
        "behind the parenthesis that opens a list",
        inFunction("write( // the pin", "    13, true);"),
      ],
      ["behind the last operand", "u32 x <- a + b // why\n; // what\n"],
      [
        "behind the operands of a condition",
        inFunction(
          "if (a = 1 // one",
          "    && b = 2 // two",
          "    || c = 3 // three",
          ") { // four",
          "    x <- 1;",
          "}",
        ),
      ],
      [
        "behind the last argument",
        inFunction("helper(1, // one", "    2 // two", "); // three"),
      ],
      ["in front of a comma", inFunction("helper(1 // one", ", 2); // two")],
      [
        "in front of the bracket that closes an index",
        "u8 x <- a[1 // one\n]; // two\n",
      ],
      [
        "around an else",
        inFunction(
          "if (a = 1) { // nothing to do",
          "} // one",
          "else // two",
          "if (a = 2) { // three",
          "    x <- 1;",
          "} else { // four",
          "}",
        ),
      ],
      [
        "in the header of a loop",
        inFunction(
          "do {",
          "    x <- 1;",
          "} // one",
          "while (x < 1); // two",
          "for (u32 i <- 0; // three",
          "    i < 1; // four",
          "    i +<- 1 // five",
          ") {} // six",
        ),
      ],
      [
        "above comments that have a line of their own",
        inFunction(
          "helper(1, // one",
          "    // two",
          "    2 + // three",
          "    /* four */",
          "    // five",
          "    3);",
        ),
      ],
      [
        "behind the opening bracket of an initializer",
        "u8[2] a <- [ // both\n    1,\n    2\n];\n",
      ],
      [
        "between the closing brackets of templates",
        "Container<Pair<A, B> // one\n    > x; // two\n",
      ],
    ])("%s", (_where, code) => CnxFormatter.expectLayout(code, code));

    it("while a block comment leaves the line open", () =>
      CnxFormatter.expectLayout(
        "scope Motor /* one */\n{ /* two */\n    u32 x /* three */\n    ;\n}\n",
        "scope Motor /* one */ { /* two */\n    u32 x /* three */;\n}\n",
      ));

    it("and no line breaks without one", () =>
      CnxFormatter.expectLayout(
        "u32 x <-\n    a +\n    b\n;\nscope Motor\n{\n}\n",
        "u32 x <- a + b;\nscope Motor {}\n",
      ));

    // Each of these is longer than its line is wide
    const long =
      "// a comment that alone passes the eightieth column of its line";
    it.each([
      ["behind a sum", `u32 DATA <- BASE + 4; ${long}\n`],
      [
        "behind the last member of an enum (#2118)",
        `enum EBase {\n    ONE,\n    TWO <- ONE + 1 ${long}\n}\n`,
      ],
      ["behind an initializer", `u8[4] a <- [0, 25, 50, 75]; ${long}\n`],
      [
        "behind the rows of a table",
        `u8[2][2] a <- [\n    [1, 2], ${long}\n    [3, 4] ${long}\n];\n`,
      ],
      [
        "between an arrow and an initializer",
        `Point p <- ${long}\n    { x: 1, y: 2 };\n`,
      ],
      [
        "between an initializer and the semicolon",
        `Point p <- { x: 1, y: 2 } ${long}\n;\n`,
      ],
      [
        "between two initializers",
        inFunction(`draw({ x: 1, y: 2 }, ${long}`, "    { x: 3, y: 4 });"),
      ],
    ])("without splitting what fits a line %s", (_where, code) =>
      CnxFormatter.expectLayout(code, code),
    );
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
