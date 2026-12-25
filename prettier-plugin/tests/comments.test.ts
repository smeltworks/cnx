/**
 * Where a comment stands: beside the token it was written behind, or on a line
 * of its own, as the author had it.
 */

import CnxFormatter from "./CnxFormatter";

describe("Comments", () => {
  describe("stay on the line of the token they follow", () => {
    it.each([
      ["a string", '    g("a" /* c */);'],
      ["a string that ends a line further down", '    g("a\\\nb" /* c */);'],
    ])("behind %s", (_token, statement) => {
      const code = `void f() {\n${statement}\n}\n`;
      return CnxFormatter.expectLayout(code, code);
    });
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
