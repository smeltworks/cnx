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
});
