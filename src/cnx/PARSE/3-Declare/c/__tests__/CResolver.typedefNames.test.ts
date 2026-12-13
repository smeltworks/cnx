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

describe("CResolver typedef names", () => {
  it("names a pointer typedef after its first declarator", () => {
    const table = new SymbolTable();
    expect(resolve("typedef struct Node *NodePtr;", table)).toEqual([
      "struct:Node",
      "type:NodePtr",
    ]);
    expect(table.isPointerTypedef("NodePtr")).toBe(true);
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
