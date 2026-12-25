/**
 * A comment may stand on any line, a directive's included.
 *
 * Every directive is crossed with every form of comment, so that a directive
 * whose token swallows what follows it fails here whatever the directive is.
 */

import { describe, expect, it } from "vitest";
import CnxSourceParser from "../CnxSourceParser";

/** Each directive that takes the rest of its line, and what precedes it */
const DIRECTIVES: ReadonlyArray<readonly [before: string, line: string]> = [
  ["", "#include <stdint.h>"],
  ["", '#include "own.h"'],
  ["", "#pragma target cortex-m7"],
  ["", "#define FAST"],
  ["", "#  define  FAST"],
  ["", "#ifdef FAST"],
  ["", "#ifndef FAST"],
  ["#ifdef FAST\n", "#else"],
  ["#ifdef FAST\n", "#endif"],
];

/** What may follow a directive, and the comments in it */
const ENDINGS: ReadonlyArray<readonly [ending: string, comments: string[]]> = [
  ["", []],
  [" ", []],
  [" \t  ", []],
  [" // why", ["// why"]],
  ["// why", ["// why"]],
  ["\t// why", ["// why"]],
  [" /// why", ["/// why"]],
  [" //", ["//"]],
  [" // 1", ["// 1"]],
  [" /* why */", ["/* why */"]],
  ["/* why */", ["/* why */"]],
  [" /**/", ["/**/"]],
  [" /***/  ", ["/***/"]],
  [" /* a * b / c **/", ["/* a * b / c **/"]],
  [" /* a */ /* b */", ["/* a */", "/* b */"]],
  [" /* a */// b", ["/* a */", "// b"]],
  [" /* a */ // b */ c", ["/* a */", "// b */ c"]],
  [" /* over\n   lines */", ["/* over\n   lines */"]],
];

const parse = (source: string) => {
  const parsed = CnxSourceParser.parse(source);
  return {
    parseErrors: parsed.parseErrors,
    includes: parsed.program.includes.map((include) => include.written),
    directives: parsed.program.directives.map((directive) => [
      directive.kind,
      directive.text,
      directive.written,
    ]),
    pragmas: parsed.targetDirectives.map((pragma) => [
      pragma.key,
      pragma.values,
    ]),
    comments: parsed.comments.map((comment) => comment.raw),
    declarations: parsed.program.declarations.length,
  };
};

describe("a comment on a directive's line", () => {
  describe.each(DIRECTIVES)("after %j%j", (before, line) => {
    const plain = parse(`${before}${line}\nu32 counter <- 0;\n`);

    it("reads the directive by itself", () => {
      expect(plain.parseErrors).toEqual([]);
      expect(plain.declarations).toBe(1);
      expect(plain.includes.length + plain.directives.length).toBeGreaterThan(
        0,
      );
    });

    it.each(ENDINGS)("%j leaves the directive as it is", (ending, comments) => {
      expect(parse(`${before}${line}${ending}\nu32 counter <- 0;\n`)).toEqual({
        ...plain,
        comments,
      });
    });
  });

  it.each([
    ["#define SIZE 256", "define-value"],
    ["#define SIZE 256 // why", "define-value"],
    ["#define SIZE /* why */ 256", "define-value"],
    ["#define SIZE/* why */256", "define-value"],
    ["#define SIZE /* a */ /* b */ 256", "define-value"],
    ["#define SIZE /* over\n   lines */ 256", "define-value"],
    ["#define SIZE / 2", "define-value"],
    ["#define SIZE /2", "define-value"],
    ["#define SIZE */", "define-value"],
    ["#define SIZE (256) // why", "define-value"],
    ["#define SIZE /* why */ (256)", "define-value"],
    ["#define SQUARE(x) ((x) * (x)) // why", "define-function"],
  ])("%j has a value or parameters still: %s", (line, kind) => {
    const parsed = CnxSourceParser.parse(`${line}\nu32 counter <- 0;\n`);
    expect(parsed.parseErrors).toEqual([]);
    expect(parsed.program.directives.map((found) => found.kind)).toEqual([
      kind,
    ]);
    expect(parsed.declarationCount).toBe(1);
  });
});
