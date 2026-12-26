/**
 * #2541: a typedef of a pointer is the pointer it names, in a C header and a
 * C++ one alike. The table follows it (`pointerTypedefOf`), and 1.4 records
 * it on each header parameter such a typedef types (`settleParameterTypedefs`).
 * A parameter typed by an array typedef is recorded as that array.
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
typedef const char const_char_t;
typedef const_char_t const_char_again_t;
typedef char plain_char_t;
typedef const char line_t[8];
typedef const char* row_t[2];
typedef const char* const fixed_row_t[2];
typedef const row_t fixed_again_t;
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
void takes_const_char(const_char_t* p);
void takes_const_char_again(const_char_again_t* p);
void takes_plain_char(plain_char_t* p);
void takes_line(line_t* p);
void takes_row(row_t* p);
void takes_fixed_row(fixed_row_t* p);
void takes_fixed_again(fixed_again_t* p);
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
  // #1609: a typedef that is const makes what the parameter points to const,
  // and one that is not leaves the parameter as it is written
  ["takes_const_char", { type: "const_char_t*", isConst: true }],
  ["takes_const_char_again", { type: "const_char_again_t*", isConst: true }],
  ["takes_plain_char", undefined],
  // A pointer to an array points to its elements: the leading `const` of an
  // array of pointers is what each of those points to, not the element's own
  ["takes_line", { type: "line_t*", isConst: true }],
  ["takes_row", undefined],
  ["takes_fixed_row", { type: "fixed_row_t*", isConst: true }],
  ["takes_fixed_again", { type: "fixed_again_t*", isConst: true }],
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
      table.settleParameterTypedefs();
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
      table.settleParameterTypedefs();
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

/**
 * A parameter typed by an array typedef, beside the declarator that spells the
 * same array: C reads the two alike (C11 6.7.8p3), and so does the table
 */
const ARRAY_PARAMETERS: ReadonlyArray<readonly [string, string]> = [
  ["mac_t p", "uint8_t p[6]"],
  ["mac_again_t p", "uint8_t p[6]"],
  // A `const` on the typedef's name is its elements'
  ["const mac_t p", "const uint8_t p[6]"],
  ["const_mac_t p", "const uint8_t p[6]"],
  ["fixed_mac_t p", "const uint8_t p[6]"],
  ["grid_t p", "uint8_t p[2][3]"],
  // An array of the typedef has its rows
  ["mac_t p[2]", "uint8_t p[2][6]"],
  ["macs_t p", "uint8_t p[2][6]"],
  // The element of an array of pointers is a pointer, const where it is
  ["names_t p", "const char *p[2]"],
  ["const names_t p", "const char *const p[2]"],
  ["fixed_names_t p", "const char *const p[2]"],
  ["pair_t p", "bytes_t p[2]"],
];

const ARRAY_TYPEDEFS = `
typedef uint8_t mac_t[6];
typedef mac_t mac_again_t;
typedef const uint8_t const_mac_t[6];
typedef const mac_t fixed_mac_t;
typedef uint8_t grid_t[2][3];
typedef mac_t macs_t[2];
typedef const char *names_t[2];
typedef const char *const fixed_names_t[2];
typedef uint8_t *bytes_t;
typedef bytes_t pair_t[2];
typedef const uint8_t const_byte_t;
typedef const_byte_t const_byte_again_t;
typedef const_byte_again_t packet_t[4];
typedef const char *text_t;
typedef text_t texts_t[2];
typedef const char *const fixed_text_t;
typedef fixed_text_t fixed_texts_t[2];
`;

/** Whether each array's elements are const by their own typedef */
const ELEMENT_TYPEDEFS: ReadonlyArray<readonly [string, boolean]> = [
  ["packet_t p", true],
  ["const_byte_t p[4]", true],
  ["fixed_texts_t p", true],
  ["fixed_text_t p[2]", true],
  // CONTROLS: what a pointer element points to is const, and it is not
  ["texts_t p", false],
  ["text_t p[2]", false],
  ["pair_t p", false],
];

describe("a parameter typed by an array typedef", () => {
  /** What the table holds of the parameter each declaration is written with */
  const settledParameters = (
    build: typeof cTable | typeof cppTable,
    parameters: readonly string[],
  ) => {
    const table = build([
      "arrays.h",
      ARRAY_TYPEDEFS +
        parameters
          .map((parameter, index) => `void takes_${index}(${parameter});`)
          .join("\n"),
    ]);
    table.settleParameterTypedefs();
    return parameters.map((_, index) => {
      const name = `takes_${index}`;
      const symbol =
        build === cTable ? table.getCSymbol(name) : table.getCppSymbol(name);
      expect(symbol?.kind).toBe("function");
      return symbol?.kind === "function" ? symbol.parameters?.[0] : undefined;
    });
  };

  for (const [language, build] of [
    ["C", cTable],
    ["C++", cppTable],
  ] as const) {
    it(`is the array it declares in a ${language} header`, () => {
      const named = settledParameters(
        build,
        ARRAY_PARAMETERS.map(([parameter]) => parameter),
      );
      const spelled = settledParameters(
        build,
        ARRAY_PARAMETERS.map(([, parameter]) => parameter),
      );
      expect(named).toEqual(spelled);
      // Control: none of them is recorded as no array at all
      expect(spelled.map((parameter) => parameter?.isArray)).toEqual(
        ARRAY_PARAMETERS.map(() => true),
      );
    });

    it(`has elements as const as their typedef in a ${language} header`, () => {
      const settled = settledParameters(
        build,
        ELEMENT_TYPEDEFS.map(([parameter]) => parameter),
      );
      expect(
        settled.map((parameter, index) => [
          ELEMENT_TYPEDEFS[index][0],
          parameter?.isArray,
          parameter?.isConst,
        ]),
      ).toEqual(
        ELEMENT_TYPEDEFS.map(([parameter, isConst]) => [
          parameter,
          true,
          isConst,
        ]),
      );
    });

    it(`is no array behind a pointer in a ${language} header`, () => {
      const [pointer] = settledParameters(build, ["mac_t *p"]);
      expect(pointer).toMatchObject({ type: "mac_t*", isArray: false });
    });
  }

  it("is no array behind a C++ reference", () => {
    const [reference] = settledParameters(cppTable, ["mac_t &p"]);
    expect(reference).toMatchObject({ isReference: true, isArray: false });
  });
});
