import { describe, expect, it } from "vitest";

import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import CppResolver from "../../../../../cnx/PARSE/3-Declare/cpp/index";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import StructLiteralAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/StructLiteralAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * #1322. ADR-014's struct-initializer rule: E0357, no position declaring a
 * type for the literal.
 *
 * Its sibling E0356 (a type written where the position already declares one)
 * is retired with the grammar alternative it rejected -- `Point { x: 1 }` no
 * longer parses -- so the cases below are the parse-error fixture's business
 * now, not this analyzer's.
 *
 * E0357 is decided from 1.2's syntax alone: whether a position supplies a
 * type is a question about where the initializer stands (#1991). E0358 (#1802)
 * asks WHICH type, so the cases run on a real program.
 */
/** The errors of `source`, transpiled as C++ when `cppMode` says so */
const errorsIn = (
  source: string,
  symbolTable: SymbolTable | undefined,
  cppMode: boolean,
) => {
  const built = testAnalysisContextFor(source, { symbolTable, cppMode });
  return new StructLiteralAnalyzer(built.context).analyze(
    built.syntax,
    ValuePositions.of(built.syntax, built.context),
  );
};

const errors = (source: string, symbolTable?: SymbolTable) =>
  errorsIn(source, symbolTable, false);

/** A C header's symbols, as Stage 2 declares them */
function header(source: string): SymbolTable {
  const table = new SymbolTable();
  const tree = HeaderParser.parseC(source).syntax;
  table.addCSymbols(CResolver.resolve(tree!, "api.h", table).symbols);
  return table;
}

/** A C++ header's symbols, as Stage 2 declares them */
function cppHeader(source: string): SymbolTable {
  const table = new SymbolTable();
  const tree = HeaderParser.parseCpp(source).syntax;
  table.addCppSymbols(CppResolver.resolve(tree!, "api.hpp", table).symbols);
  return table;
}

const struct = "struct Point { u32 x; u32 y; }\n";

describe("StructLiteralAnalyzer (E0357)", () => {
  it("rejects an inferred initializer that no position types", () => {
    const [found] = errors(struct + "void f() {\n    { x: 1, y: 1 };\n}");
    expect(found.code).toBe("E0357");
    expect(found.span.line).toBe(3);
  });

  it("accepts every position that supplies a type, including a return", () => {
    // The last three were rejected by the codegen throw this replaces (#1277):
    // a return, a return inside a scope method, and a `for` header.
    const source = [
      struct.trim(),
      "struct Box { Point c; }",
      "void takes(Point p) { }",
      "Point atFileScope <- { x: 1, y: 1 };",
      "Point returned() { return { x: 2, y: 2 }; }",
      "scope S { public Point make() { return { x: 3, y: 3 }; } }",
      "void f() {",
      "    Point a <- { x: 4, y: 4 };",
      "    a <- { x: 5, y: 5 };",
      "    Box b <- { c: { x: 6, y: 6 } };",
      "    takes({ x: 7, y: 7 });",
      "    for (Point p <- { x: 8, y: 8 }; p.x < 9; p.x +<- 1) { }",
      "}",
    ].join("\n");
    expect(errors(source)).toEqual([]);
  });

  it("stays silent when a position supplies a type this pass cannot name", () => {
    // A field of a struct declared in an included C header: the position
    // supplies a type, and asking for its NAME would answer null and fire a
    // false E0357. Nine `tests/interop/anonymous-structs` fixtures are this
    // shape, and they are what caught it.
    expect(
      errors("void f() {\n    Foreign c <- { flags: { a: 1 } };\n}"),
    ).toEqual([]);
  });
});

// #1802, owner ruling 2026-09-28: "a bitmap should be defined the exact same
// way it is anywhere else, being inside a struct changes nothing". A bitmap is
// its backing integer, set field by field after, so `{ A: 1 }` is no bitmap's
// value, and no scalar's either: each was emitted as a designated
// initializer that C rejects.
describe("StructLiteralAnalyzer (E0358)", () => {
  const types =
    "bitmap8 Flags { A, B, C[6] }\nstruct Cfg { u32 word; Flags f; }\nenum Mode { OFF, ON }\n";
  const codes = (source: string, symbolTable?: SymbolTable) =>
    errors(source, symbolTable).map(
      (error) => `${error.code} ${error.span.line}`,
    );

  it.each([
    ["a primitive", "u32 x <- { a: 1 };"],
    ["a string", "string<8> s <- { a: 1 };"],
    ["a bitmap", "Flags v <- { A: 1 };"],
    ["an enum", "Mode m <- { a: 1 };"],
    ["a bitmap field", "Cfg c <- { word: 1, f: { A: 1 } };"],
    ["an array's element", "u8[2] a <- [{ a: 1 }, 2];"],
  ])("rejects a struct initializer as %s", (_label, line) => {
    expect(codes(`${types}void f() {\n    ${line}\n}`)).toEqual(["E0358 5"]);
  });

  it("rejects it in a return, an assignment and an argument", () => {
    const source = [
      types.trim(),
      "void h(Flags p) { }",
      "Flags g() {",
      "    return { A: 1 };",
      "}",
      "void f() {",
      "    Flags v <- 0;",
      "    v <- { A: 1 };",
      "    h({ A: 1 });",
      "}",
    ].join("\n");
    expect(codes(source)).toEqual(["E0358 6", "E0358 10", "E0358 11"]);
  });

  it("stays silent for a struct, and for a bitmap given its integer", () => {
    const source = [
      types.trim(),
      "void f() {",
      "    Cfg c <- { word: 1, f: 3 };",
      "    Cfg[2] cs <- [{ word: 1, f: 0 }, { word: 2, f: 1 }];",
      "    Flags v <- 5;",
      "}",
    ].join("\n");
    expect(errors(source)).toEqual([]);
  });

  it("leaves an array's whole initializer to E0866", () => {
    expect(codes(`${types}void f() {\n    u8[2] a <- { a: 1 };\n}`)).toEqual(
      [],
    );
  });

  it("names a bitmap's own remedy: its integer, then its fields", () => {
    const [found] = errors(`${types}void f() {\n    Flags v <- { A: 1 };\n}`);
    expect(found.helpText).toContain("'Flags v <- 0; v.<field> <- true;'");
  });

  it("rejects a header's scalar and accepts a header's struct", () => {
    const table = header(
      "typedef int CInt;\ntypedef struct { int x; } CPoint;\n",
    );
    expect(
      codes(
        "void f() {\n    CInt i <- { a: 1 };\n    CPoint p <- { x: 1 };\n}",
        table,
      ),
    ).toEqual(["E0358 2"]);
  });
  // #1760 second review: the question is "is this a struct?", so a type
  // with no category -- a pointer or function-pointer typedef, an ADR-029
  // function type -- is rejected, while a union and a typedef whose struct
  // is recorded under its tag are not
  it("asks whether a header's type is a struct, typedefs followed", () => {
    const table = header(
      [
        "struct Obj;",
        "typedef struct Obj *Handle;",
        "typedef void (*cb_t)(void);",
        "typedef union { int i; float f; } Num;",
        "typedef struct _Tagged { int a; } Tagged;",
      ].join("\n"),
    );
    expect(
      codes(
        [
          "void f() {",
          "    Handle h <- { a: 1 };",
          "    cb_t c <- { a: 1 };",
          "    Num n <- { i: 1 };",
          "    Tagged t <- { a: 1 };",
          "}",
        ].join("\n"),
        table,
      ),
    ).toEqual(["E0358 2", "E0358 3"]);
  });

  it("rejects an ADR-029 function type", () => {
    expect(
      codes("void handler() {\n}\nvoid f() {\n    handler h <- { a: 1 };\n}"),
    ).toEqual(["E0358 4"]);
  });

  it("stays silent on a type it does not know", () => {
    expect(codes("void f() {\n    Mystery m <- { a: 1 };\n}")).toEqual([]);
  });
});

// #1760 second review: ADR-014 makes an array's whole initializer ADR-035's
// list, E0866, at every position. #1782: that rule is
// WholeArrayValueAnalyzer's, so a struct initializer there is not E0358 here.
describe("StructLiteralAnalyzer (a whole-array position)", () => {
  const types = [
    "struct S { u32 a; }",
    "struct D { S[2] items; u32 n; }",
    "struct B { u8[4] data; }",
    "void take(u8[4] buf) {\n}",
  ].join("\n");
  const codes = (body: string) =>
    errors(`${types}\nvoid f() {\n${body}\n}`).map((e) => e.code);

  it.each([
    ["an array of structs as a field", "    D d <- { items: { a: 1 }, n: 1 };"],
    ["an array of scalars as a field", "    B b <- { data: { a: 1 } };"],
    ["an assignment target", "    S[2] sa;\n    sa <- { a: 3 };"],
    ["an array parameter", "    take({ a: 1 });"],
  ])("leaves a struct initializer at %s to E0866", (_label, body) => {
    expect(codes(body)).toEqual([]);
  });
});

// #1991: positions are carried down 1.2's syntax, so each place the walk
// passes a position through, or deliberately does not, is asserted directly.
describe("StructLiteralAnalyzer -- positions on 1.2's syntax", () => {
  const codes = (body: string) =>
    errors(`${struct}void f(bool c) {\n${body}\n}`).map((e) => e.code);

  it("types both arms of a ternary from the declaration", () => {
    expect(
      codes("    Point p <- (c) ? { x: 1, y: 2 } : { x: 3, y: 4 };"),
    ).toEqual([]);
  });

  it("gives a subscript no type, even under a typed position", () => {
    expect(codes("    u8[2] a;\n    u8 v <- a[{ x: 1, y: 2 }];")).toEqual([
      "E0357",
    ]);
  });

  it("gives a for loop's init and update assignments no type", () => {
    expect(
      codes(
        "    Point p;\n    for (p <- { x: 1, y: 2 }; c; p <- { x: 3, y: 4 }) { }",
      ),
    ).toEqual(["E0357", "E0357"]);
  });
});

// #2061: C keeps the last of two values for one field and discards the first,
// which MISRA C:2012 Rule 9.4 forbids, so the value the program means is a
// guess. The question is the initializer's own text, so it is asked whatever
// the initializer builds, and even where nothing types it.
describe("StructLiteralAnalyzer (E0964)", () => {
  const types =
    "struct Point { u32 x; u32 y; }\nstruct Box { Point corner; u32 x; }\n";
  const found = (line: string, symbolTable?: SymbolTable) =>
    errors(`${types}void f() {\n    ${line}\n}`, symbolTable).map(
      (error) =>
        `${error.code} ${error.span.line}:${error.span.column} ${error.message}`,
    );

  it.each([
    ["each field once", "Point p <- { x: 1, y: 2 };"],
    [
      "a nested initializer writing a name its enclosing one writes",
      "Box b <- { x: 1, corner: { x: 2, y: 3 } };",
    ],
  ])("accepts %s", (_label, line) => {
    expect(found(line)).toEqual([]);
  });

  it("reports the second write of a field, once per repeat, naming the first", () => {
    expect(found("Point p <- { x: 1, y: 2, x: 3, x: 4 };")).toEqual([
      "E0964 4:29 Field 'x' is written twice in one initializer: first at 4:17, again here",
      "E0964 4:35 Field 'x' is written twice in one initializer: first at 4:17, again here",
    ]);
  });

  it("reports a nested initializer's repeat", () => {
    expect(found("Box b <- { corner: { y: 1, y: 2 }, x: 3 };")).toEqual([
      "E0964 4:31 Field 'y' is written twice in one initializer: first at 4:25, again here",
    ]);
  });

  it("asks it of a header's struct", () => {
    expect(
      found(
        "Pair p <- { a: 1, a: 2 };",
        header("typedef struct { int a; int b; } Pair;"),
      ),
    ).toEqual([
      "E0964 4:22 Field 'a' is written twice in one initializer: first at 4:16, again here",
    ]);
  });

  it("asks it where nothing types the initializer", () => {
    expect(
      errors(`${types}void f() {\n    { x: 1, x: 2 };\n}`).map((e) => e.code),
    ).toEqual(["E0357", "E0964"]);
  });
});

describe("StructLiteralAnalyzer (E0968)", () => {
  // #2602: variables whose struct type has no name, and a struct holding one
  // under a type with a name
  const UNNAMED = `struct { int a; int b; } loose;
struct { int a; int b; } rows[2];
struct { struct { int x; } inner; int b; } nested;
typedef struct { struct { int x; } inner; } Holder;`;
  // A parameter of such a type, which only C can declare: C++ defines no
  // type in a parameter
  const PARAMETER = "void take(struct { int a; } p);";
  const foundIn = (line: string, symbolTable: SymbolTable, cppMode: boolean) =>
    errorsIn(
      `void f(mut Holder holder) {\n    ${line}\n}`,
      symbolTable,
      cppMode,
    ).map((error) => `${error.code} ${error.span.column} ${error.message}`);

  it.each([
    ["C", () => header(UNNAMED), false],
    ["C++ from a C header", () => header(UNNAMED), true],
    ["C++ from a C++ header", () => cppHeader(UNNAMED), true],
  ])(
    "rejects in %s a value no place with a named type encloses",
    (_, table, cppMode) => {
      const symbolTable = table();
      const found = (line: string) => foundIn(line, symbolTable, cppMode);
      expect(found("loose <- { a: 1, b: 2 };")).toEqual([
        "E0968 13 Cannot write a struct value to 'loose': its struct type has no name, and no place enclosing it has one",
      ]);
      expect(found("rows[0] <- { a: 1, b: 2 };")).toEqual([
        "E0968 15 Cannot write a struct value to 'rows[0]': its struct type has no name, and no place enclosing it has one",
      ]);
      expect(found("nested.inner <- { x: 1 };")).toEqual([
        "E0968 20 Cannot write a struct value to 'nested.inner': its struct type has no name, and no place enclosing it has one",
      ]);
      expect(found("rows <- [{ a: 1, b: 2 }, { a: 3, b: 4 }];")).toEqual([
        "E0968 12 Cannot write a list to 'rows': its struct type has no name, and no place enclosing it has one",
      ]);
    },
  );

  it.each([false, true])(
    "rejects a value for a C parameter of such a type (cppMode %s)",
    (cppMode) => {
      expect(
        foundIn("take({ a: 1 });", header(UNNAMED + PARAMETER), cppMode),
      ).toEqual([
        "E0968 9 Cannot write a struct value here: its struct type has no name, so nothing can spell it",
      ]);
    },
  );

  it.each([
    ["a member of a place whose type has a name", "holder.inner <- { x: 1 };"],
    ["an element copied to another", "rows[0] <- rows[1];"],
    ["a field", "loose.a <- 1;"],
  ])("accepts %s", (_, line) => {
    expect(foundIn(line, header(UNNAMED), false)).toEqual([]);
  });
});
