/**
 * #2541: a typedef of a pointer is the pointer it names, in a C header and a
 * C++ one alike. The table follows it (`pointerTypedefOf`), and 1.4 records
 * it on each header parameter such a typedef types (`settleParameterPointers`).
 */
import { describe, expect, it } from "vitest";

import CResolver from "../c/index";
import CppResolver from "../cpp/index";
import SymbolTable from "../SymbolTable";
import CTestHelpers from "../c/__tests__/testHelpers";
import CppTestHelpers from "../cpp/__tests__/testHelpers";
import type ITypeAsRead from "../../../types/symbols/ITypeAsRead";

const TYPEDEFS = `
typedef uint8_t* bytes_t;
typedef const uint8_t* const_bytes_t;
typedef bytes_t bytes_again_t;
typedef const bytes_t fixed_t;
typedef struct Point { int x; } Point, *PointRef;
typedef struct Device* DeviceRef;
typedef uint8_t buffer_t[4];
typedef uint8_t* const fixed_pointer_t;
typedef const char* const* names_t;
typedef const char* const_text_t;
typedef const const_text_t fixed_text_t;
typedef const char* const fixed_name_t;
`;

const FUNCTIONS = `
void takes(bytes_t p);
void takes_const(const_bytes_t p);
void takes_fixed(const bytes_t p);
void takes_out(bytes_t* p);
void takes_fixed_out(const bytes_t* p);
void takes_const_out(const_bytes_t* p);
void takes_point(PointRef p);
void takes_spelled(uint8_t* p);
void takes_array(bytes_t p[2]);
void takes_maker(bytes_t (*make)(void));
void takes_fixed_pointer(fixed_pointer_t p);
void takes_fixed_slot(bytes_t* const* p);
void takes_names(names_t p);
void takes_fixed_text_out(fixed_text_t* p);
void takes_fixed_name_out(fixed_name_t* p);
void takes_fixed_pointer_out(fixed_pointer_t* p);
void takes_fixed_slot_out(fixed_t* p);
`;

/** What each function's parameter is read as, once 1.4 has settled it */
const SETTLED: ReadonlyArray<readonly [string, ITypeAsRead | undefined]> = [
  ["takes", { type: "uint8_t*", isConst: false }],
  ["takes_const", { type: "uint8_t*", isConst: true }],
  // A const pointer to bytes that are not
  ["takes_fixed", { type: "uint8_t*", isConst: false }],
  ["takes_out", { type: "uint8_t**", isConst: false }],
  ["takes_fixed_out", { type: "uint8_t* const*", isConst: false }],
  ["takes_const_out", { type: "uint8_t**", isConst: true }],
  ["takes_point", { type: "Point*", isConst: false }],
  // `const` after the `*` is on the pointer, not on what it points to
  ["takes_fixed_pointer", { type: "uint8_t*", isConst: false }],
  ["takes_fixed_slot", { type: "uint8_t** const*", isConst: false }],
  // The `const` between its `*`s stays, as a spelled parameter's does
  ["takes_names", { type: "char* const*", isConst: true }],
  // A pointer to a typedef that is a const pointer, by a `const` on a
  // typedef's name or a declarator's last `* const`, points to a const one
  ["takes_fixed_text_out", { type: "char* const*", isConst: true }],
  ["takes_fixed_name_out", { type: "char* const*", isConst: true }],
  ["takes_fixed_pointer_out", { type: "uint8_t* const*", isConst: false }],
  ["takes_fixed_slot_out", { type: "uint8_t* const*", isConst: false }],
  // A parameter that spells its pointer, an array of them, and a pointer to
  // a function are each read as they are written
  ["takes_spelled", undefined],
  ["takes_array", undefined],
  ["takes_maker", undefined],
];

function cTable(...headers: ReadonlyArray<readonly [string, string]>) {
  const table = new SymbolTable();
  for (const [file, source] of headers) {
    const tree = CTestHelpers.parseC(source);
    expect(tree).not.toBeNull();
    table.addCSymbols(CResolver.resolve(tree!, file, table).symbols);
  }
  return table;
}

function cppTable(...headers: ReadonlyArray<readonly [string, string]>) {
  const table = new SymbolTable();
  for (const [file, source] of headers) {
    const header = CppTestHelpers.parseCpp(source);
    expect(header).not.toBeNull();
    table.addCppSymbols(CppResolver.resolve(header!, file, table).symbols);
  }
  return table;
}

/** The settled `spelledPointer` of a function's first parameter */
function settled(
  symbol: ReturnType<SymbolTable["getCSymbol" | "getCppSymbol"]>,
): ITypeAsRead | undefined {
  expect(symbol?.kind).toBe("function");
  return symbol?.kind === "function"
    ? symbol.parameters?.[0]?.spelledPointer
    : undefined;
}

describe("a typedef of a pointer (#2541)", () => {
  const tables = {
    C: () => cTable(["types.h", TYPEDEFS + FUNCTIONS]),
    "C++": () =>
      cppTable([
        "types.hpp",
        `${TYPEDEFS}
using using_bytes_t = uint8_t*;
using using_const_bytes_t = const uint8_t*;
${FUNCTIONS}`,
      ]),
  };

  for (const [language, build] of Object.entries(tables)) {
    it(`is the pointer it names in a ${language} header`, () => {
      const table = build();
      expect(table.pointerTypedefOf("bytes_t")).toEqual({
        type: "uint8_t*",
        isConst: false,
      });
      expect(table.pointerTypedefOf("const_bytes_t")).toEqual({
        type: "uint8_t*",
        isConst: true,
      });
      expect(table.pointerTypedefOf("bytes_again_t")).toEqual({
        type: "uint8_t*",
        isConst: false,
      });
      // `const` on the pointer itself is no `const` on what it points to
      expect(table.pointerTypedefOf("fixed_t")).toEqual({
        type: "uint8_t*",
        isConst: false,
      });
      expect(table.pointerTypedefOf("PointRef")).toEqual({
        type: "Point*",
        isConst: false,
      });
      expect(table.pointerTypedefOf("fixed_pointer_t")).toEqual({
        type: "uint8_t*",
        isConst: false,
      });
      expect(table.pointerTypedefOf("DeviceRef")).toEqual({
        type: "Device*",
        isConst: false,
      });
      for (const name of ["buffer_t", "Point", "uint8_t", "undeclared_t"]) {
        expect(table.pointerTypedefOf(name)).toBeNull();
      }
    });

    it(`is recorded on each ${language} header parameter it types`, () => {
      const table = build();
      table.settleParameterPointers();
      const lookup =
        language === "C"
          ? (name: string) => table.getCSymbol(name)
          : (name: string) => table.getCppSymbol(name);
      for (const [name, expected] of SETTLED) {
        expect([name, settled(lookup(name))]).toEqual([name, expected]);
      }
    });
  }

  it("is read with `using` as with `typedef` in a C++ header", () => {
    const table = tables["C++"]();
    expect(table.pointerTypedefOf("using_bytes_t")).toEqual({
      type: "uint8_t*",
      isConst: false,
    });
    expect(table.pointerTypedefOf("using_const_bytes_t")).toEqual({
      type: "uint8_t*",
      isConst: true,
    });
  });

  it("is read as the parameter's own header reads it", () => {
    for (const build of [cTable, cppTable]) {
      const table = build(
        ["first.h", "typedef uint8_t* item_t; void first(item_t p);"],
        ["second.h", "typedef uint16_t* item_t; void second(item_t p);"],
      );
      table.settleParameterPointers();
      const lookup = (name: string) =>
        build === cTable ? table.getCSymbol(name) : table.getCppSymbol(name);
      expect(settled(lookup("first"))).toEqual({
        type: "uint8_t*",
        isConst: false,
      });
      expect(settled(lookup("second"))).toEqual({
        type: "uint16_t*",
        isConst: false,
      });
    }
  });
});
