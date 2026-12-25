/**
 * Where CResolver takes a typedef or variable name from, on 1.2's lowered
 * header (#1991): the first declarator, else the declaration specifiers.
 */
import { describe, it, expect } from "vitest";
import CResolver from "../index";
import SymbolTable from "../../SymbolTable";
import TestHelpers from "./testHelpers";

function resolve(source: string, table: SymbolTable): string[] {
  return CResolver.resolve(
    TestHelpers.parseC(source)!,
    "t.h",
    table,
  ).symbols.map((s) => `${s.kind}:${s.name}`);
}

/** Each symbol a header declares, a typedef with the type it names */
function declared(source: string): string[] {
  return CResolver.resolve(
    TestHelpers.parseC(source)!,
    "t.h",
    new SymbolTable(),
  ).symbols.map((s) =>
    s.kind === "type"
      ? `${s.name} = ${s.type}${(s.arrayDimensions ?? []).map((n) => `[${n}]`).join("")}`
      : `${s.kind}:${s.name}`,
  );
}

describe("CResolver typedef names", () => {
  it("names a pointer typedef after its first declarator", () => {
    const table = new SymbolTable();
    expect(resolve("typedef struct Node *NodePtr;", table)).toEqual([
      "struct:Node",
      "type:NodePtr",
    ]);
    expect(table.isPointerTypedef("NodePtr")).toBe(true);
  });

  // #1609: the brackets of an array of pointers are the typedef's, as an array
  // of anything is; a function pointer's are its parameters'
  it("keeps the sizes of a typedef of an array of pointers", () => {
    expect(
      declared(
        [
          "typedef const char *names_t[2];",
          "typedef int cells_t[2][3];",
          "typedef const char *text_t;",
          "typedef void (*fill_t)(int values[4]);",
          "typedef void sink_t(int values[4]);",
        ].join("\n"),
      ),
    ).toEqual([
      "names_t = char*[2]",
      "cells_t = int[2][3]",
      "text_t = char*",
      "fill_t = void (*)(int values[4])",
      "sink_t = void (int values[4])",
    ]);
  });

  // #1609: C knows a tag without `struct` only where a typedef has its name
  it.each([
    ["no typedef", "struct dev { int id; };", true],
    ["a typedef of its name", "typedef struct dev { int id; } dev;", false],
    ["another typedef", "typedef struct dev { int id; } dev_t;", true],
    ["a pointer typedef", "typedef struct dev { int id; } *dev;", true],
    ["an array typedef", "typedef struct dev { int id; } devs_t[2];", true],
    ["one of several", "typedef struct dev { int id; } dev_t, dev;", false],
  ])("asks for `struct` before a tag with %s: %s", (_label, source, needs) => {
    const symbols = CResolver.resolve(
      TestHelpers.parseC(source)!,
      "t.h",
      new SymbolTable(),
    ).symbols;
    expect(symbols.find((symbol) => symbol.kind === "struct")).toMatchObject({
      name: "dev",
      needsStructKeyword: needs,
    });
  });

  // C11 6.2.3: a tag and an ordinary identifier are in different name
  // spaces, so a declaration that defines a tag can declare a variable of the
  // same name, as `extern struct tm tm;` does without the definition
  it("declares a variable named as the enum it defines", () => {
    expect(resolve("enum Mode { A } Mode;", new SymbolTable())).toEqual([
      "enum:Mode",
      "enum_member:A",
      "variable:Mode",
    ]);
  });

  it("declares a variable named as the struct it defines", () => {
    expect(
      resolve("struct Point { int x; } Point;", new SymbolTable()),
    ).toEqual(["struct:Point", "variable:Point"]);
  });
});

// #1609: a typedef of a pointer to a struct with no tag, or of an array of it,
// is not the struct. Read as it, `uart[1].SR` subscripted a struct value.
describe("CResolver, a typedef of a struct with no tag", () => {
  it.each([
    ["a pointer", "*Registers", ["Registers = struct { int x; }*"]],
    ["an array", "Tri[3]", ["Tri = struct { int x; }[3]"]],
    ["a function", "Make(void)", ["Make = struct { int x; } (void)"]],
    ["itself", "Dev", ["struct:Dev", "Dev = struct { int x; }"]],
    [
      "itself, then a pointer to it",
      "Dev, *DevPtr",
      ["struct:Dev", "Dev = struct { int x; }", "DevPtr = Dev*"],
    ],
    [
      "each of these, spelled by the one that names it",
      "*DevPtr, Dev, Devs[2], Again",
      [
        "struct:Dev",
        "DevPtr = Dev*",
        "Dev = struct { int x; }",
        "Devs = Dev[2]",
        "Again = Dev",
      ],
    ],
  ])("declares %s", (_what, declarators, symbols) => {
    expect(declared(`typedef struct { int x; } ${declarators};`)).toEqual(
      symbols,
    );
  });

  it("keeps its members under the text that spells it, where nothing names it", () => {
    const table = new SymbolTable();
    resolve("typedef struct { int x; } *Registers;", table);
    expect(table.getStructFields("Registers")).toBeUndefined();
    expect([...table.getStructFields("struct { int x; }")!.keys()]).toEqual([
      "x",
    ]);
    // A generated header includes the one that declares it (#1164)
    expect(table.isPointerTypedef("Registers")).toBe(true);
  });

  it("keeps the constants of an enum its body defines as its own (#2510)", () => {
    const { symbols } = CResolver.resolve(
      TestHelpers.parseC("typedef struct { enum { A } kind; } *Registers;")!,
      "t.h",
      new SymbolTable(),
    );
    expect(symbols[0]).toMatchObject({
      kind: "enum_member",
      name: "A",
      inStruct: "struct { enum {A} kind; }",
    });
  });
});

// #1609: `*DevPtr, Dev` names one struct twice. Only the first name was marked,
// so a handle named second was passed by value, a type C had not defined.
describe("CResolver, each typedef a declaration lists", () => {
  it("marks a pointer and a handle wherever each stands", () => {
    const table = new SymbolTable();
    resolve("typedef struct dev *DevPtr, Dev, Make(void);", table);
    expect(table.isPointerTypedef("DevPtr")).toBe(true);
    expect(table.isOpaqueType("DevPtr")).toBe(false);
    expect(table.isPointerTypedef("Dev")).toBe(false);
    expect(table.isOpaqueType("Dev")).toBe(true);
    // A function returning the struct is no handle to it
    expect(table.isOpaqueType("Make")).toBe(false);
  });

  it("ties the tag to each name of the struct itself", () => {
    const table = new SymbolTable();
    resolve(
      "typedef struct tri_s { int x; } Tri[3], *TriRef, Point, Again;",
      table,
    );
    expect(
      ["Tri", "TriRef", "Point", "Again"].map((name) =>
        table.getStructTagForTypedef(name),
      ),
    ).toEqual([undefined, undefined, "tri_s", "tri_s"]);
  });
});
