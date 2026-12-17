/**
 * #2602: a value of a member whose struct or union has no name is written
 * through a type the output can name. 2.2 plans the place (`UnnamedPlaces`)
 * and 2.3 spells it (`UnnamedPlaceSpelling`): in C as a member of the nearest
 * enclosing struct whose type has a name, in C++ through `decltype` of the
 * member. These run the whole transpiler over a header, so the header's
 * reading, 2.2 and 2.3 meet as they do in a build.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import Transpiler from "../../../Transpiler";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import UnnamedPlaceSpelling from "../../../../cnx/TRANSPILE/3-Render/codegen/helpers/UnnamedPlaceSpelling";
import AnonymousStructName from "../../../../cnx/utils/AnonymousStructName";

const HEADER = `#ifndef PANEL_H
#define PANEL_H
#include <stdint.h>
typedef struct {
    struct { uint16_t clock; uint16_t width; } timing;
    struct { struct { uint8_t a; uint8_t b; } deep; uint8_t c; } outer;
    struct { uint8_t lo; uint8_t hi; } pairs[3];
    union { uint32_t wide; uint8_t narrow; } either;
    struct { struct { uint8_t lo; uint8_t hi; } pairs[2]; uint8_t n; } items[2];
    char label[4];
    uint8_t raw[4];
} Panel;
#endif
`;

const SOURCE = `#include "panel.h"
mut u32 calls <- 0;
u32 pick() {
    calls +<- 1;
    return calls % 2;
}
void fill(mut Panel panel, u32 i, u8 k) {
    panel.timing <- { clock: 1000, width: 320 };
    panel.outer.deep <- { a: 4, b: 5 };
    panel.pairs <- [{ lo: 7, hi: 8 }, { lo: 9, hi: 10 }, { lo: 11, hi: 12 }];
    panel.pairs[i] <- { lo: 13, hi: 14 };
    panel.either <- { wide: 15 };
    panel.items[pick()].pairs <- [{ lo: 31, hi: 32 }, { lo: 33, hi: 34 }];
    panel.outer.deep <- (k = 1) ? { a: 41, b: 42 } : { a: 43, b: 44 };
}
Panel made <- {
    raw: "\\377b",
    label: "ab",
    items: [
        { pairs: [{ lo: 0, hi: 0 }, { lo: 0, hi: 0 }], n: 0 },
        { pairs: [{ lo: 0, hi: 0 }, { lo: 0, hi: 0 }], n: 0 }
    ],
    either: { wide: 0 },
    pairs: [{ lo: 0, hi: 0 }, { lo: 0, hi: 0 }, { lo: 0, hi: 0 }],
    outer: { deep: { a: 0, b: 0 }, c: 0 },
    timing: { clock: 0, width: 0 }
};
`;

const generated = new Map<boolean, string>();
let directory: string;

/** The generated source of `fill.cnx`, in C or C++ */
async function generate(cppRequired: boolean): Promise<string> {
  const outDir = join(directory, cppRequired ? "cpp" : "c");
  const result = await new Transpiler(
    {
      input: join(directory, "fill.cnx"),
      outDir,
      noCache: true,
      target: "host",
      cppRequired,
    },
    NodeFileSystem.instance,
  ).transpile({ kind: "files" });
  expect(result.errors.map((error) => error.message)).toEqual([]);
  return readFileSync(
    join(outDir, cppRequired ? "fill.cpp" : "fill.c"),
    "utf8",
  );
}

beforeAll(async () => {
  directory = mkdtempSync(join(tmpdir(), "cnx-unnamed-places-"));
  writeFileSync(join(directory, "panel.h"), HEADER);
  writeFileSync(join(directory, "fill.cnx"), SOURCE);
  generated.set(false, await generate(false));
  generated.set(true, await generate(true));
});

afterAll(() => {
  rmSync(directory, { recursive: true, force: true });
});

describe("C writes an unnamed member's value as a member of its holder", () => {
  const c = () => generated.get(false)!;

  it("a member, and a member nested in another with no name", () => {
    expect(c()).toContain(
      "panel->timing = ((Panel){ .timing = { .clock = 1000U, .width = 320U } }).timing;",
    );
    expect(c()).toContain(
      "panel->outer.deep = ((Panel){ .outer = { .deep = { .a = 4U, .b = 5U } } }).outer.deep;",
    );
  });

  it("an element, designated by its first index", () => {
    expect(c()).toContain(
      "panel->pairs[i] = ((Panel){ .pairs = { [0] = { .lo = 13U, .hi = 14U } } }).pairs[0];",
    );
  });

  it("a union's member", () => {
    expect(c()).toContain(
      "panel->either = ((Panel){ .either = { .wide = 15U } }).either;",
    );
  });

  it("a whole array's list, in a temporary of the holder read through its member", () => {
    expect(c()).toContain(
      "const Panel cnx_tmp0 = { .pairs = {{ .lo = 7U, .hi = 8U }, { .lo = 9U, .hi = 10U }, { .lo = 11U, .hi = 12U }} };",
    );
    expect(c()).toMatch(
      /panel->pairs\[(cnx_tmp\d+)\] = cnx_tmp0\.pairs\[\1\];/,
    );
  });

  it("an index below the holder whose call runs once, read before the pointer", () => {
    expect(c()).toMatch(
      /const uint32_t (cnx_tmp\d+) = pick\(\);\n\s*Panel \*const (cnx_tmp\d+) = &\(\*panel\);\n.*\n\s*\(\*\2\)\.items\[\1\]\.pairs\[/,
    );
  });

  it("each arm of a ternary", () => {
    expect(c()).toContain(
      "(k == 1) ? ((Panel){ .outer = { .deep = { .a = 41U, .b = 42U } } }).outer.deep : ((Panel){ .outer = { .deep = { .a = 43U, .b = 44U } } }).outer.deep;",
    );
  });

  it("says why above the statement", () => {
    expect(c()).toContain(UnnamedPlaceSpelling.commentFor(false));
  });

  it("keeps a string literal for an array member", () => {
    expect(c()).toContain('.label = "ab"');
  });
});

describe("C++ names an unnamed member's type with a typedef of decltype", () => {
  const cpp = () => generated.get(true)!;

  it("a member", () => {
    expect(cpp()).toMatch(
      /typedef decltype\(panel\.timing\) (cnx_tmp\d+);\s*panel\.timing = \1\{ \.clock = 1000U, \.width = 320U \};/,
    );
  });

  it("each arm of a ternary, through one typedef", () => {
    expect(cpp()).toMatch(
      /typedef decltype\(panel\.outer\.deep\) (cnx_tmp\d+);\s*panel\.outer\.deep = \(k == 1\) \? \1\{ \.a = 41U, \.b = 42U \} : \1\{ \.a = 43U, \.b = 44U \};/,
    );
  });

  // cppcheck cannot parse a decltype's braced value as a ternary operand or
  // under a subscript (internalAstError)
  it("never writes a value as decltype(...){ ... }", () => {
    expect(cpp()).not.toMatch(/decltype\([^)]*\)\{/);
  });

  it("an element, through a typedef of its array's type before the statement", () => {
    expect(cpp()).toMatch(
      /typedef decltype\(panel\.pairs\) (cnx_tmp\d+);\s*panel\.pairs\[i\] = \1\{ \{ \.lo = 13U, \.hi = 14U \} \}\[0\];/,
    );
  });

  it("a whole array's list, and a pointer that reaches it once", () => {
    expect(cpp()).toContain(
      "const decltype(panel.items[pick()].pairs) cnx_tmp",
    );
    expect(cpp()).toMatch(
      /auto \*const cnx_tmp\d+ = &panel\.items\[pick\(\)\]\.pairs;/,
    );
  });

  it("says why above the statement", () => {
    expect(cpp()).toContain(UnnamedPlaceSpelling.commentFor(true));
  });
});

describe("a header struct's initializer (#1767, GCC before 11)", () => {
  const cpp = () => generated.get(true)!;

  it("lists its members in the header's order, not the order written", () => {
    expect(cpp()).toMatch(/Panel made = \{ \.timing = .*\.label = .*\.raw = /);
  });

  it("writes a C++ array member's string as its characters", () => {
    expect(cpp()).toContain(".label = { 'a', 'b', '\\0' }");
    expect(cpp()).toContain(
      ".raw = { (uint8_t)'\\377', (uint8_t)'b', (uint8_t)'\\0' }",
    );
  });
});

describe("UnnamedPlaceSpelling.named", () => {
  it("passes a type with a name", () => {
    expect(UnnamedPlaceSpelling.named("Panel")).toBe("Panel");
  });

  it("refuses to spell a struct with no name", () => {
    const unnamed = AnonymousStructName.spell("struct", [
      {
        type: "uint8_t",
        declarator: {
          name: "a",
          pointerLevels: [],
          arrayDimensions: [],
          functionPointerParams: null,
        },
      },
    ]);
    expect(() => UnnamedPlaceSpelling.named(unnamed)).toThrow(
      "a struct type with no name is spelled only from its place",
    );
  });
});
