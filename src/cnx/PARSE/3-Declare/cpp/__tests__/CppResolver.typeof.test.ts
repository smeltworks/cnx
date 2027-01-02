/**
 * GNU C++'s `__typeof__` in a header: the declaration that holds it is
 * declared, and so is what stands behind it. The C++ grammar had no such
 * specifier, so the declaration was lost, and a class with such a member took
 * the rest of the header with it.
 */

import { describe, it, expect } from "vitest";
import CppResolver from "../index";
import SymbolTable from "../../SymbolTable";
import TestHelpers from "./testHelpers";

/** Each symbol a header declares: its kind, name, type and parameter types */
function declared(source: string): unknown[][] {
  const header = TestHelpers.parseCpp(source);
  expect(header).not.toBeNull();
  return CppResolver.resolve(header!, "widths.hpp").symbols.map((symbol) => [
    symbol.kind,
    symbol.name,
    ...("type" in symbol ? [symbol.type] : []),
    ...("parameters" in symbol && symbol.parameters
      ? [symbol.parameters.map((parameter) => parameter.type)]
      : []),
  ]);
}

const LAST = ["function", "last", "unsigned long"];

describe("CppResolver a declaration that holds typeof", () => {
  it.each([
    ["__typeof__"],
    ["__typeof"],
    ["__typeof_unqual__"],
    ["__typeof_unqual"],
  ])("declares a function whose parameter is %s of a type name", (keyword) => {
    expect(
      declared(
        `unsigned int take(${keyword}(unsigned char *) bytes);
         unsigned long last(void);`,
      ),
    ).toEqual([
      ["function", "take", "unsigned int", [`${keyword}(unsigned char*)`]],
      LAST,
    ]);
  });

  it("declares a variable of the type, its words kept apart", () => {
    expect(
      declared(
        `extern __typeof__(const unsigned long) total, other;
         unsigned long last(void);`,
      ),
    ).toEqual([
      ["variable", "total", "__typeof__(const unsigned long)"],
      ["variable", "other", "__typeof__(const unsigned long)"],
      LAST,
    ]);
  });

  it("declares a variable of an expression's type, and nothing named for the keyword", () => {
    expect(
      declared(
        `extern __typeof__(1UL + 1UL) total;
         unsigned long last(void);`,
      ),
    ).toEqual([["variable", "total", "__typeof__(1UL+1UL)"], LAST]);
  });

  it("declares a typedef and an alias of the type", () => {
    expect(
      declared(
        `typedef __typeof__(int (*)(void)) hook_t;
         using wide_t = __typeof__(unsigned long);
         unsigned long last(void);`,
      ),
    ).toEqual([
      ["type", "hook_t", "__typeof__(int(*)(void))"],
      ["type", "wide_t", "__typeof__(unsigned long)"],
      LAST,
    ]);
  });

  it("declares a struct's fields of the type", () => {
    const symbolTable = new SymbolTable();
    const header = TestHelpers.parseCpp(
      `struct Holder {
         __typeof__(unsigned long) count;
         __typeof__(unsigned char *) bytes;
       };`,
    );
    expect(header).not.toBeNull();
    CppResolver.resolve(header!, "holder.hpp", symbolTable);

    const fields = symbolTable.getStructFields("Holder");
    expect(fields?.get("count")?.type).toBe("__typeof__(unsigned long)");
    expect(fields?.get("bytes")?.type).toBe("__typeof__(unsigned char*)");
  });

  it("declares a class with such a method, and what stands behind the class", () => {
    expect(
      declared(
        `class Counter {
         public:
           __typeof__(unsigned int) next(__typeof__(int) by);
         };
         unsigned long last(void);`,
      ),
    ).toEqual([
      ["class", "Counter"],
      [
        "function",
        "Counter::next",
        "__typeof__(unsigned int)",
        ["__typeof__(int)"],
      ],
      LAST,
    ]);
  });

  it("reads the keyword in a body, and what stands behind the body", () => {
    expect(
      declared(
        `static inline unsigned long twice(unsigned long value) {
           __typeof__(value) doubled = value * 2;
           return doubled;
         }
         unsigned long last(void);`,
      ),
    ).toEqual([
      ["function", "twice", "unsigned long", ["unsigned long"]],
      LAST,
    ]);
  });

  // NEGATIVE CONTROL: the specifier C++ itself has is read as before
  it("reads decltype as before", () => {
    expect(
      declared(
        `unsigned int take(decltype(1) which);
         extern decltype(1UL) total;`,
      ),
    ).toEqual([
      ["function", "take", "unsigned int", ["decltype(1)"]],
      ["variable", "total", "decltype(1UL)"],
    ]);
  });

  // NEGATIVE CONTROL: `typeof` alone is a name under -std=c++NN, and stays one
  it("reads typeof alone as a name", () => {
    expect(declared("int typeof(int value);")).toEqual([
      ["function", "typeof", "int", ["int"]],
    ]);
  });
});
