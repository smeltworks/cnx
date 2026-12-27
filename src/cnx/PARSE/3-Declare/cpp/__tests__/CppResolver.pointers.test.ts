/**
 * CppResolver pointer and const spellings (#1991): what 1.2 lowers from `*`
 * and `const` reaches field and parameter symbols.
 */

import { describe, it, expect } from "vitest";
import CppResolver from "../index";
import SymbolTable from "../../SymbolTable";
import TestHelpers from "./testHelpers";
import ICppFunctionSymbol from "../../../../types/symbols/cpp/ICppFunctionSymbol";

function functionNamed(
  source: string,
  name: string,
): ICppFunctionSymbol | undefined {
  const header = TestHelpers.parseCpp(source);
  expect(header).not.toBeNull();
  const result = CppResolver.resolve(header!, "dev.hpp");
  return result.symbols.find(
    (symbol): symbol is ICppFunctionSymbol =>
      symbol.kind === "function" && symbol.name === name,
  );
}

describe("CppResolver pointer and const spellings", () => {
  it("keeps every `*` of a pointer field's type", () => {
    const symbolTable = new SymbolTable();
    const header = TestHelpers.parseCpp(`class Dev { int* p; int** pp; };`);
    expect(header).not.toBeNull();
    CppResolver.resolve(header!, "dev.hpp", symbolTable);

    const fields = symbolTable.getStructFields("Dev");
    expect(fields?.get("p")?.type).toBe("int*");
    expect(fields?.get("pp")?.type).toBe("int**");
  });

  // #2778: a data member keeps its leading qualifiers, as a C struct's field
  // does
  it.each([
    ["const char* name;", "name", "const char*"],
    ["volatile int count;", "count", "volatile int"],
    ["const volatile int status;", "status", "const volatile int"],
    ["char* text;", "text", "char*"],
  ])("records a field declared %s as %s", (member, name, type) => {
    const symbolTable = new SymbolTable();
    const header = TestHelpers.parseCpp(`struct Named { ${member} };`);
    expect(header).not.toBeNull();
    CppResolver.resolve(header!, "named.hpp", symbolTable);

    expect(symbolTable.getStructFields("Named")?.get(name)?.type).toBe(type);
  });

  it("spells an unnamed class by its members' qualified types", () => {
    const symbolTable = new SymbolTable();
    const header = TestHelpers.parseCpp(
      `struct Outer { struct { const char* name; } inner; };`,
    );
    expect(header).not.toBeNull();
    CppResolver.resolve(header!, "outer.hpp", symbolTable);

    expect(symbolTable.getStructFields("Outer")?.get("inner")?.type).toBe(
      "struct { const char *name; }",
    );
  });

  // A call through a pointer to a function is judged by the function, and only
  // the pointer can be assigned, so the record says which is a variable
  it.each([
    ["uint32_t (*hook)(uint32_t code);", true],
    ["char* (*hook)(void) = nullptr;", true],
    ["void (*hook[2])(int);", true],
    // Brackets that only group change nothing, as in a C header
    ["uint32_t ((*hook))(uint32_t code);", true],
    ["void (((*hook[2])))(int);", true],
    ["uint32_t ((*hook)(uint32_t code));", true],
    ["uint32_t ((hook))(uint32_t code);", undefined],
    ["uint32_t hook(uint32_t code);", undefined],
    ["uint32_t (hook)(uint32_t code);", undefined],
    ["uint32_t* hook(uint32_t code);", undefined],
    ["void (*hook(int number))(int);", undefined],
  ])("records whether `%s` declares a variable", (source, isVariable) => {
    const hook = functionNamed(source, "hook");
    expect(hook).toBeDefined();
    expect(hook?.isVariable).toBe(isVariable);
  });

  // C++ has no function that returns a function, so a list behind a list is
  // what the pointer starts with
  it("reads a pointer's initializer in parentheses as none of its lists", () => {
    const hook = functionNamed(
      `uint32_t (*hook)(uint32_t code, int step)(start);`,
      "hook",
    );
    expect(hook?.isVariable).toBe(true);
    expect(hook?.parameters?.map(({ name }) => name)).toEqual(["code", "step"]);
  });

  // What stands behind a pointer's list says how the function it points to
  // throws, and is no part of the pointer's type
  it.each(["", " noexcept", " noexcept(true)", " throw()"])(
    "types a pointer to a function declared `(uint32_t code)%s`",
    (behind) => {
      const symbolTable = new SymbolTable();
      const header = TestHelpers.parseCpp(
        `struct Hooks { uint32_t (*run)(uint32_t code)${behind}; };`,
      );
      expect(header).not.toBeNull();
      CppResolver.resolve(header!, "hooks.hpp", symbolTable);
      expect(symbolTable.getStructFields("Hooks")?.get("run")?.type).toBe(
        "uint32_t (*)(uint32_t code)",
      );
    },
  );

  it("types a named pointer parameter as a pointer", () => {
    const f = functionNamed(`struct Dev; void f(Dev* d);`, "f");
    expect(f?.parameters?.[0]).toMatchObject({ name: "d", type: "Dev*" });
  });

  it("types an unnamed pointer parameter as a pointer", () => {
    const g = functionNamed(`void g(int*);`, "g");
    expect(g?.parameters?.[0]?.type).toBe("int*");
  });

  it("leaves a value parameter's type alone", () => {
    const h = functionNamed(`void h(int n);`, "h");
    expect(h?.parameters?.[0]).toMatchObject({
      name: "n",
      type: "int",
      isConst: false,
    });
  });

  it("marks a const parameter const", () => {
    const k = functionNamed(`void k(const char* s);`, "k");
    expect(k?.parameters?.[0]).toMatchObject({ name: "s", isConst: true });
  });
});
