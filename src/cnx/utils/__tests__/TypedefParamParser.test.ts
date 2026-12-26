/**
 * Unit tests for TypedefParamParser
 */

import { describe, expect, it } from "vitest";
import TypedefParamParser from "../TypedefParamParser";

describe("TypedefParamParser", () => {
  // #2774: a function type as C tells function types apart: no names, and
  // no qualifier of a parameter itself, what it points to keeping its own
  describe("functionIdentity", () => {
    it.each([
      [
        "named parameters",
        "uint8_t",
        "(int32_t code, const char *text)",
        "uint8_t(int32_t,const char*)",
      ],
      [
        "a pointee without const",
        "uint8_t",
        "(int32_t, char*)",
        "uint8_t(int32_t,char*)",
      ],
      [
        "a parameter's own qualifiers",
        "void",
        "(const int32_t x, char * const p)",
        "void(int32_t,char*)",
      ],
      [
        "a const between pointers",
        "void",
        "(char * const * names)",
        "void(char*const*)",
      ],
      [
        "qualifiers after the type",
        "void",
        "(char const volatile *)",
        "void(const volatile char*)",
      ],
      ["a struct tag", "void", "(struct Dev *d, struct Dev)", "void(Dev*,Dev)"],
      ["a type after a qualifier", "void", "(const Dev)", "void(Dev)"],
      [
        "type keywords",
        "void",
        "(unsigned int, unsigned char c)",
        "void(unsigned int,unsigned char)",
      ],
      ["a result that is a pointer", "const char *", "(void)", "const char*()"],
      ["an empty list", "int", "()", "int()"],
      ["a result's own const", "const int", "()", "int()"],
      [
        "an array, as the pointer it is adjusted to",
        "void",
        "(const char rows[2][16])",
        "void(const char*[16])",
      ],
      [
        "an array of one size, as a pointer",
        "uint8_t",
        "(int32_t values[2])",
        "uint8_t(int32_t*)",
      ],
      [
        "a pointer to an array, as that array's parameter",
        "void",
        "(const char (* const rows)[16])",
        "void(const char*[16])",
      ],
      [
        "an array of pointers",
        "void",
        "(char *const names[2])",
        "void(char*const*)",
      ],
      [
        "a pointer to a function",
        "void",
        "(uint8_t (* inner)(int32_t))",
        "void(uint8_t (*inner)(int32_t))",
      ],
      [
        "a reference's referred type, which keeps its const",
        "void",
        "(const Reading & r, Reading &)",
        "void(const Reading&,Reading&)",
      ],
      ["no parameter list", "int", "int", "int()"],
    ])("reads %s", (_shape, result, parameters, identity) => {
      expect(TypedefParamParser.functionIdentity(result, parameters)).toBe(
        identity,
      );
    });
  });

  describe("parameterTypes", () => {
    it.each([
      ["(int32_t code, const char *text)", ["int32_t", "const char*"]],
      ["(void)", []],
      ["()", []],
      ["( )", []],
      ["int", []],
      ["(int, ...)", ["int", "..."]],
    ])("reads %s as %j", (parameters, types) => {
      expect(
        TypedefParamParser.parameterTypes(parameters).map((part) => part.key),
      ).toEqual(types);
    });

    // #2786: C reads an array parameter as a pointer to its element
    // (C11 6.7.6.3p7), the sizes after its first kept
    it.each([
      [
        "an array",
        "(const uint8_t grid[4][0x8])",
        { key: "const uint8_t*[8]", type: "const uint8_t*", rows: [8] },
      ],
      [
        "an unnamed array",
        "(uint8_t [2])",
        { key: "uint8_t*", type: "uint8_t*", rows: [] },
      ],
      [
        "an array sized by a name",
        "(uint8_t rows[2][ROW])",
        { key: "uint8_t*[ROW]", type: "uint8_t*", rows: ["ROW"] },
      ],
      [
        "a pointer to an array",
        "(int32_t (*rows)[4])",
        { key: "int32_t*[4]", type: "int32_t*", rows: [4] },
      ],
    ])("reads %s as a pointer", (_shape, parameters, part) => {
      expect(TypedefParamParser.parameterTypes(parameters)).toEqual([
        {
          ...part,
          isArray: true,
          isConst: false,
          isVolatile: false,
          isFunctionPointer: false,
        },
      ]);
    });

    it.each([
      [
        "a pointer to a function",
        "(void (*done)(int))",
        "void (*done)(int)",
        true,
      ],
      [
        "an array of pointers to functions",
        "(void (*all[2])(int))",
        "void (*all[2])(int)",
        false,
      ],
    ])(
      "reads no type from %s",
      (_shape, parameters, key, isFunctionPointer) => {
        expect(TypedefParamParser.parameterTypes(parameters)).toEqual([
          {
            key,
            type: null,
            rows: [],
            isArray: false,
            isConst: false,
            isVolatile: false,
            isFunctionPointer,
          },
        ]);
      },
    );

    // C drops a parameter's own qualifiers from the function's type; on a
    // typedef of an array they are the elements', so they are kept apart
    it.each([
      ["const mac_t b", "mac_t", true, false],
      ["mac_t const b", "mac_t", true, false],
      ["volatile mac_t b", "mac_t", false, true],
      ["mac_t b", "mac_t", false, false],
      ["constraint_t c", "constraint_t", false, false],
      ["const uint8_t *const b", "const uint8_t*", false, false],
      ["volatile uint8_t *volatile b", "volatile uint8_t*", false, false],
    ])(
      "keeps the own qualifiers of %s apart from %s: const %s, volatile %s",
      (parameter, type, isConst, isVolatile) => {
        const [part] = TypedefParamParser.parameterTypes(`(${parameter})`);
        expect(part.type).toBe(type);
        expect(part.isConst).toBe(isConst);
        expect(part.isVolatile).toBe(isVolatile);
      },
    );

    // A message names a type as C writes it with no name
    it.each([
      ["const char *text", "const char*"],
      ["char *const *texts", "char* const*"],
      ["const char *const texts[2]", "const char* const*"],
      ["const char (*rows)[8]", "const char (*)[8]"],
      ["uint8_t cube[2][3][4]", "uint8_t (*)[3][4]"],
      ["const names_t names", "const names_t"],
      ["const volatile names_t names", "const volatile names_t"],
      ["void (*done)(void)", "void (*)(void)"],
      ["char *(*const make)(int count)", "char* (*)(int count)"],
    ])("spells %s as %s", (parameter, spelled) => {
      const [part] = TypedefParamParser.parameterTypes(`(${parameter})`);
      expect(TypedefParamParser.spelled(part)).toBe(spelled);
    });
  });

  describe("resultType", () => {
    it.each([
      ["const char *", "const char*"],
      ["const int", "int"],
      ["struct Dev *", "Dev*"],
      ["unsigned long", "unsigned long"],
      ["const Reading &", "const Reading&"],
    ])("reads %s as %s", (result, type) => {
      expect(TypedefParamParser.resultType(result)).toEqual({
        key: type,
        type,
        rows: [],
        isArray: false,
        isConst: false,
        isVolatile: false,
        isFunctionPointer: false,
      });
    });

    it("reads no type from a result that is a pointer to a function", () => {
      expect(TypedefParamParser.resultType("int (*)(void)").type).toBeNull();
    });
  });

  // C's `f()` declares no prototype; `f(void)` declares no parameter
  describe("isUnprototyped", () => {
    it.each([
      ["()", true],
      ["( )", true],
      ["(void)", false],
      ["(int)", false],
    ])("reads %s: %s", (parameters, unprototyped) => {
      expect(TypedefParamParser.isUnprototyped(parameters)).toBe(unprototyped);
    });
  });
});

describe("TypedefParamParser.split", () => {
  it.each([
    ["int a, int b", ["int a", "int b"]],
    ["void (*cb)(int, int), int n", ["void (*cb)(int, int)", "int n"]],
    ["int a[sizeof(int[2])], int n", ["int a[sizeof(int[2])]", "int n"]],
    ["struct { int a, b; } *p, int n", ["struct { int a, b; } *p", "int n"]],
    // C++: a template's arguments are one parameter's
    ["std::pair<int, int> p, int n", ["std::pair<int, int> p", "int n"]],
    [
      "Grid<Row<int, 4>, (4 > 2)> g, int n",
      ["Grid<Row<int, 4>, (4 > 2)> g", "int n"],
    ],
    // A `<` inside brackets compares two values
    [
      "uint8_t b[(COUNT < 8) ? 8 : COUNT], int n",
      ["uint8_t b[(COUNT < 8) ? 8 : COUNT]", "int n"],
    ],
    // A bracket in a literal opens and closes nothing
    ["int a['('], int n", ["int a['(']", "int n"]],
    ['int a[sizeof "]"], int n', ['int a[sizeof "]"]', "int n"]],
    ["int a[1'000], int b[2'000]", ["int a[1'000]", "int b[2'000]"]],
    ["int", ["int"]],
    ["", []],
  ])("(%s)", (list, parameters) => {
    expect(TypedefParamParser.split(list)).toEqual(parameters);
  });

  it.each([
    "(std::pair<int, int> p, int n)",
    "(int a['('], int n)",
    "(int a[')'], int n)",
  ])("counts a function type's parameters by it: %s", (parameters) => {
    expect(TypedefParamParser.parameterTypes(parameters)).toHaveLength(2);
  });
});
