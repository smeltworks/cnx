import { describe, expect, it } from "vitest";

import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import CppResolver from "../../../../../cnx/PARSE/3-Declare/cpp/index";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import DeclaredFieldsAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/DeclaredFieldsAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #2061: E0963, a name a struct does not declare, written as one of its
 * fields -- in an initializer, or read or written through a `.name` -- for a
 * cnx struct, and a header struct whose fields are every member it holds.
 */
const diagnostics = (source: string, symbolTable?: SymbolTable) => {
  const built = testAnalysisContextFor(source, {
    symbolTable,
    cppMode: false,
  });
  return new DeclaredFieldsAnalyzer(
    built.context,
    ValuePositions.of(built.syntax, built.context),
  ).analyze(built.syntax);
};

const errors = (source: string, symbolTable?: SymbolTable): string[] =>
  diagnostics(source, symbolTable).map(
    (e) => `${e.span.line}:${e.span.column} ${e.message}`,
  );

/** A C or C++ header's symbols, as Stage 2 declares them */
function header(source: string, cpp = false): SymbolTable {
  const table = new SymbolTable();
  if (cpp) {
    const tree = HeaderParser.parseCpp(source).syntax;
    table.addCppSymbols(CppResolver.resolve(tree!, "api.hpp", table).symbols);
  } else {
    const tree = HeaderParser.parseC(source).syntax;
    table.addCSymbols(CResolver.resolve(tree!, "api.h", table).symbols);
  }
  return table;
}

/** Reads `p.<member>`, a `Point` a header declares, in a function */
const readsMember = (member: string): string => `u8 main() {
    mut Point p;
    i32 v <- p.${member};
    return 0;
}`;

const DECLS = `struct Inner { u8 a; }
struct Outer { Inner inner; Inner[2] list; }
bitmap8 Flags { ready, busy, level[6] }
struct Holder { Flags flags; u8 length; }`;

const inMain = (body: string): string =>
  `${DECLS}\nu8 main() {\n    ${body}\n    return 0;\n}`;

describe("DeclaredFieldsAnalyzer", () => {
  it.each([
    ["an initializer's declared fields", "Inner i <- { a: 1 };"],
    [
      "a nested initializer and an element of a list",
      "Outer o <- { inner: { a: 1 }, list: [{ a: 2 }*] };",
    ],
    [
      "a chain through a field and an element",
      "Outer o <- { inner: { a: 1 }, list: [{ a: 2 }*] }; u8 v <- o.list[1].a + o.inner.a;",
    ],
    [
      "a bitmap's field, E0882's",
      "mut Holder h <- { flags: 0, length: 1 }; h.flags.ready <- true;",
    ],
    [
      "a length property, and a field named like one",
      "Holder h <- { flags: 0, length: 1 }; u32 n <- h.memory_byte_length + h.length;",
    ],
    [
      "a member of an array of structs, E0927's",
      "Outer o <- { inner: { a: 1 }, list: [{ a: 1 }*] }; u8 v <- o.list.z;",
    ],
    ["a member of a type's name, E0897's", "u8 v <- Inner.z;"],
  ])("accepts %s", (_, body) => {
    expect(errors(inMain(body))).toEqual([]);
  });

  it.each([
    ["an initializer's field", "Inner i <- { a: 1, z: 2 };", "6:23"],
    [
      "a nested initializer's field",
      "Outer o <- { inner: { a: 1, z: 2 }, list: [{ a: 3 }*] };",
      "6:32",
    ],
    [
      "a field of a list's element",
      "Outer o <- { list: [{ a: 1, z: 2 }*], inner: { a: 3 } };",
      "6:32",
    ],
    ["a read", "Inner i <- { a: 1 }; u8 v <- i.z;", "6:34"],
    ["a write", "mut Inner i <- { a: 1 }; i.z <- 2;", "6:30"],
    [
      "a field of an element of a field",
      "Outer o <- { list: [{ a: 1 }*], inner: { a: 3 } }; u8 v <- o.list[0].z;",
      "6:72",
    ],
  ])("rejects %s", (_, body, at) => {
    expect(errors(inMain(body))).toEqual([`${at} 'Inner' has no field 'z'`]);
  });

  it("reports a chain once, at its first undeclared field", () => {
    expect(
      errors(
        inMain(
          "Outer o <- { inner: { a: 1 }, list: [{ a: 2 }*] }; u8 v <- o.missing.a;",
        ),
      ),
    ).toEqual(["6:64 'Outer' has no field 'missing'"]);
  });

  it("names a scope's struct by its cnx name", () => {
    const source = `scope S {
    struct Local { u8 b; }
}
u8 main() {
    S.Local l <- { b: 1, q: 2 };
    return l.b;
}`;
    expect(errors(source)).toEqual(["5:25 'S.Local' has no field 'q'"]);
  });

  it("reports a name a header struct does not declare", () => {
    const table = header("typedef struct { int a; unsigned flag : 1; } Point;");
    const source = `u8 main() {
    Point p <- { a: 1, flag: 1, other: 2 };
    i32 v <- p.missing;
    return 0;
}`;
    expect(errors(source, table)).toEqual([
      "2:32 'Point' has no field 'other'",
      "3:14 'Point' has no field 'missing'",
    ]);
    // The declaration is the header's, which the file need not include
    // itself to reach the struct
    expect(
      diagnostics(source, table).map((e) => e.declaredAt?.sourcePath),
    ).toEqual(["api.h", "api.h"]);
  });

  // The struct's fields are not every member it holds, so a name they do
  // not list may be one of its members
  it.each([
    ["a member with no name", "int kind; union { int i; float f; };", "i"],
    ["members a macro writes", "HEADER_FIELDS; int value;", "id"],
    [
      "a member a macro writes beside a type",
      "TRACE_FIELD int count;",
      "trace",
    ],
  ])("leaves a header struct with %s alone", (_, body, member) => {
    const table = header(`typedef struct { ${body} } Point;`);
    expect(errors(readsMember(member), table)).toEqual([]);
  });

  it("leaves a C++ class alone, whose members include its functions", () => {
    const table = header(
      "struct Point { int a; int total() const { return a; } };",
      true,
    );
    expect(errors(readsMember("total"), table)).toEqual([]);
  });

  // ADR-015: a struct is given all of its value, or none of it
  describe("a struct given part of its value", () => {
    const PAIR = `struct Pair { u8 a; u8 b; }
struct Wide { u8 a; u8 b; u8 c; }
struct Nest { Pair inner; u8 n; }`;
    const coded = (source: string) =>
      diagnostics(source).map(
        (e) => `${e.code} ${e.span.line}:${e.span.column} ${e.message}`,
      );
    const inRun = (body: string) =>
      `${PAIR}\nu8 run() {\n    ${body}\n    return 0;\n}`;

    it.each([
      [
        "an initializer that leaves a field out",
        "mut Pair q <- { a: 1 };",
        ["E0965 5:18 struct initializer for 'Pair' leaves out 'b'"],
      ],
      [
        "one that leaves several out, each named",
        "Wide w <- { b: 1 };",
        ["E0965 5:14 struct initializer for 'Wide' leaves out 'a' and 'c'"],
      ],
      [
        "a nested initializer, and the one holding it",
        "Nest n <- { inner: { a: 1 } };",
        [
          "E0965 5:14 struct initializer for 'Nest' leaves out 'n'",
          "E0965 5:23 struct initializer for 'Pair' leaves out 'b'",
        ],
      ],
      [
        "an element of a list",
        "Pair[2] ps <- [{ a: 1, b: 2 }, { b: 3 }];",
        ["E0965 5:35 struct initializer for 'Pair' leaves out 'a'"],
      ],
      [
        "a value written to a field",
        "mut Nest n <- { inner: { a: 1, b: 2 }, n: 3 }; n.inner <- { a: 4 };",
        ["E0965 5:62 struct initializer for 'Pair' leaves out 'b'"],
      ],
    ])("reports %s (E0965)", (_, body, expected) => {
      expect(coded(inRun(body))).toEqual(expected);
    });

    it.each([
      ["every field given", "Pair p <- { a: 1, b: 2 };"],
      ["every field, in another order", "Pair p <- { b: 2, a: 1 };"],
      [
        "a mut struct written a field at a time",
        "mut Pair p; p.a <- 1; p.b <- 2;",
      ],
      ["a copy of a whole struct", "Pair p <- { a: 1, b: 2 }; Pair q <- p;"],
    ])("accepts %s", (_, body) => {
      expect(coded(inRun(body))).toEqual([]);
    });

    it("reports a read-only struct with no initializer, in a function, a scope and the file (E0966)", () => {
      const source = `${PAIR}
Pair origin;
mut Pair moving;
scope Store {
    Pair kept;
}
u8 run() {
    Wide w;
    mut Pair written;
    written.a <- 1;
    written.b <- 2;
    return w.a + written.a;
}`;
      expect(coded(source)).toEqual([
        "E0966 4:0 read-only 'origin' has no initializer, so its fields 'a' and 'b' of 'Pair' are never written",
        "E0966 7:4 read-only 'kept' has no initializer, so its fields 'a' and 'b' of 'Pair' are never written",
        "E0966 10:9 read-only 'w' has no initializer, so its fields 'a', 'b' and 'c' of 'Wide' are never written",
      ]);
    });

    it("reports a header struct given part of its value, but not a union, which holds one member, unless it holds none", () => {
      const table = header(
        "typedef struct { int a; int b; } Point; typedef union { int i; float f; } Value;",
      );
      const source = `u8 main() {
    Point p <- { a: 1 };
    Value v <- { i: 1 };
    Point none;
    Value unset;
    return 0;
}`;
      expect(
        diagnostics(source, table).map((e) => `${e.code} ${e.message}`),
      ).toEqual([
        "E0965 struct initializer for 'Point' leaves out 'b'",
        "E0966 read-only 'none' has no initializer, so its fields 'a' and 'b' of 'Point' are never written",
        "E0966 read-only 'unset' has no initializer, so 'Value', a union, is never given a value",
      ]);
    });
  });
});
