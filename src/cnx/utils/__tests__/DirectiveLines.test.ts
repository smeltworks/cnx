import { describe, expect, it } from "vitest";

import DirectiveLines from "../DirectiveLines";

/** Each directive's name and what follows it, trimmed */
const said = (text: string): string[] =>
  DirectiveLines.of(text).map((directive) =>
    `${directive.name} ${directive.rest.trim()}`.trim(),
  );

describe("DirectiveLines", () => {
  it("gives a directive's place, line, name and what follows the name", () => {
    const text = 'int x;\n#include "a.h"\nint y;\n';

    expect(DirectiveLines.of(text)).toEqual([
      {
        start: text.indexOf("#"),
        end: text.indexOf("\nint y"),
        line: 2,
        name: "include",
        rest: ' "a.h"',
      },
    ]);
  });

  // #1829: C replaces a comment before it reads a directive
  it("reads no directive inside a block comment", () => {
    expect(said('/*\n#include "a.h"\n*/\n#define B 1\n')).toEqual([
      "define B 1",
    ]);
  });

  it("reads no directive inside a line comment", () => {
    expect(said('// #include "a.h"\n#define B 1\n')).toEqual(["define B 1"]);
  });

  it("reads a directive after a comment that ends on its line", () => {
    expect(said('/* note\n */ #include "a.h"\n')).toEqual(['include "a.h"']);
  });

  it("reads no directive whose # follows other text on its line", () => {
    expect(said('int x; #include "a.h"\n')).toEqual([]);
  });

  it("reads none on a line a backslash-newline joins to text before it", () => {
    expect(said('int x = 1 + \\\n#include "a.h"\n')).toEqual([]);
  });

  it("joins a directive a backslash-newline continues, and spans both lines", () => {
    const text = "#define LONG \\\n  2\nint x;\n";

    const [directive] = DirectiveLines.of(text);

    expect(directive.rest).toBe(" LONG   2");
    expect(directive.end).toBe(text.indexOf("\nint x"));
    expect(directive.line).toBe(1);
  });

  // The compilers join two lines across blanks behind the backslash as well
  it.each([" ", "\t", " \f\v "])("joins two lines across %j", (blanks) => {
    const splice = `\\${blanks}\n`;

    expect(said(`#include ${splice}"a.h"\n`)).toEqual(['include "a.h"']);
    expect(said(`#define TEXT "a${splice}b"\n`)).toEqual(['define TEXT "ab"']);
    expect(said(`int x = 1 + ${splice}#include "a.h"\n`)).toEqual([]);
    expect(said(`// a comment ${splice}#include "a.h"\n`)).toEqual([]);
    expect(
      DirectiveLines.of(`#define LONG ${splice}2\n#undef LONG\n`).map(
        (directive) => directive.line,
      ),
    ).toEqual([1, 3]);
  });

  it("keeps a directive a block comment carries onto the next line as one", () => {
    const text = '#include /* a\n b */ "a.h"\n#define C 3\n';

    expect(said(text)).toEqual(['include "a.h"', "define C 3"]);
    expect(DirectiveLines.of(text)[0].end).toBe(text.indexOf("\n#define"));
    expect(DirectiveLines.of(text)[1].line).toBe(3);
  });

  it("starts no comment inside a string literal", () => {
    expect(said('char *s = "/*";\n#include "a.h"\n')).toEqual([
      'include "a.h"',
    ]);
  });

  it("keeps // inside a quoted include name", () => {
    expect(said('#include "a//b.h"\n')).toEqual(['include "a//b.h"']);
  });

  it("ends an unclosed character constant at its line's end", () => {
    expect(said("#error don't\n#define D 4\n")).toEqual([
      "error don't",
      "define D 4",
    ]);
  });

  it("reads the %: digraph as #", () => {
    expect(said('%:include "a.h"\n')).toEqual(['include "a.h"']);
  });

  it("reads a lone # as a directive with no name", () => {
    expect(DirectiveLines.of("#\nint x;\n")).toEqual([
      { start: 0, end: 1, line: 1, name: "", rest: "" },
    ]);
  });

  it("skips a byte order mark before the first directive", () => {
    expect(said('\uFEFF#include "a.h"\n')).toEqual(['include "a.h"']);
  });

  it("counts lines across CRLF line ends", () => {
    const lines = DirectiveLines.of("int x;\r\n#define E 5\r\n#endif\r\n");

    expect(lines.map((directive) => directive.line)).toEqual([2, 3]);
  });

  describe("includes", () => {
    it("names each file an include names, with its form and its directive", () => {
      const text = '#include "a.h"\n#include <b.h> trailing\n';
      const lines = DirectiveLines.of(text);

      expect(DirectiveLines.includes(lines)).toEqual([
        { path: "a.h", isLocal: true, directive: lines[0] },
        { path: "b.h", isLocal: false, directive: lines[1] },
      ]);
    });

    it("names no file for an include a macro names, nor for include_next", () => {
      const lines = DirectiveLines.of(
        '#include CONFIG\n#include_next "a.h"\n#define X "a.h"\n',
      );

      expect(DirectiveLines.includes(lines)).toEqual([]);
    });
  });

  // Review of #2745: what a `#define` names is read once, for every reader
  describe("defined", () => {
    it.each([
      ["#define LIMIT 4", { name: "LIMIT", isFunctionLike: false }],
      [
        "#define AREA(w, h) ((w) * (h))",
        { name: "AREA", isFunctionLike: true },
      ],
      ["#  define  SPACED (4)", { name: "SPACED", isFunctionLike: false }],
      ["#define EMPTY", { name: "EMPTY", isFunctionLike: false }],
    ])("reads %s", (line, expected) => {
      expect(DirectiveLines.defined(DirectiveLines.of(line)[0])).toEqual(
        expected,
      );
    });

    // NEGATIVE CONTROL: no other directive defines anything
    it("reads nothing from a directive that is not a #define", () => {
      expect(
        DirectiveLines.defined(DirectiveLines.of("#undef LIMIT")[0]),
      ).toBeNull();
    });
  });
});
