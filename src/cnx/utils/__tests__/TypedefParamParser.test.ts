/**
 * Unit tests for TypedefParamParser
 */

import { describe, expect, it } from "vitest";
import TypedefParamParser from "../TypedefParamParser";

describe("TypedefParamParser", () => {
  describe("parse", () => {
    // The base type is derived by dropping a trailing parameter name. These
    // rows are the corpus that replacement was checked against when it stopped
    // using /\s+\w+$/ (S8786), kept so the behavior stays pinned -- in
    // particular that a trailing token which is not a plain identifier is left
    // alone rather than cut at the last space.
    it.each([
      ["a named parameter", "void (*)(rect_t area)", "rect_t"],
      ["an unnamed parameter", "void (*)(rect_t)", "rect_t"],
      [
        "a multi-word type with a name",
        "void (*)(unsigned int count)",
        "unsigned int",
      ],
      [
        "a multi-word type with no name",
        "void (*)(unsigned int)",
        "unsigned int",
      ],
      ["a struct-qualified type", "void (*)(struct foo_t item)", "foo_t"],
    ])("derives the base type from %s", (_label, signature, expected) => {
      const result = TypedefParamParser.parse(signature as string);

      expect(result).not.toBeNull();
      expect(result!.params[0].baseType).toBe(expected);
    });

    it("should parse simple callback with pointer params", () => {
      const result = TypedefParamParser.parse(
        "void (*)(widget_t *, const rect_t *, uint8_t *)",
      );

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("void");
      expect(result!.params).toHaveLength(3);

      expect(result!.params[0].isPointer).toBe(true);
      expect(result!.params[0].isConst).toBe(false);
      expect(result!.params[0].baseType).toBe("widget_t");

      expect(result!.params[1].isPointer).toBe(true);
      expect(result!.params[1].isConst).toBe(true);
      expect(result!.params[1].baseType).toBe("rect_t");

      expect(result!.params[2].isPointer).toBe(true);
      expect(result!.params[2].isConst).toBe(false);
      expect(result!.params[2].baseType).toBe("uint8_t");
    });

    it("does not read a type named const... as const", () => {
      // #2063: `constraint_t` begins with the letters of `const`
      const result = TypedefParamParser.parse("void (*)(constraint_t*c)");

      expect(result!.params[0].isConst).toBe(false);
      expect(result!.params[0].baseType).toBe("constraint_t");
    });

    it("reads a const after the * as the pointer's, not the pointee's", () => {
      // #2348 review: 1.2 keeps `uint8_t*const buf`'s words apart now
      const result = TypedefParamParser.parse(
        "void (*)(uint8_t*const buf, const uint8_t*const src)",
      );

      expect(result!.params[0].isConst).toBe(false);
      expect(result!.params[0].baseType).toBe("uint8_t");
      expect(result!.params[1].isConst).toBe(true);
    });

    it("should parse callback without spaces (C grammar format)", () => {
      // This is the actual format from CResolver - getText() may strip spaces
      const result = TypedefParamParser.parse(
        "void (*)(widget_t*,const rect_t*,uint8_t*)",
      );

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("void");
      expect(result!.params).toHaveLength(3);

      expect(result!.params[0].isPointer).toBe(true);
      expect(result!.params[0].isConst).toBe(false);
      expect(result!.params[0].baseType).toBe("widget_t");

      expect(result!.params[1].isPointer).toBe(true);
      expect(result!.params[1].isConst).toBe(true);
      expect(result!.params[1].baseType).toBe("rect_t");

      expect(result!.params[2].isPointer).toBe(true);
      expect(result!.params[2].isConst).toBe(false);
      expect(result!.params[2].baseType).toBe("uint8_t");
    });

    it("should parse callback with value params", () => {
      const result = TypedefParamParser.parse("void (*)(Point p)");

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("void");
      expect(result!.params).toHaveLength(1);

      expect(result!.params[0].isPointer).toBe(false);
      expect(result!.params[0].isConst).toBe(false);
      expect(result!.params[0].baseType).toBe("Point");
    });

    it("should parse callback with no params", () => {
      const result = TypedefParamParser.parse("void (*)(void)");

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("void");
      expect(result!.params).toHaveLength(0);
    });

    it("should parse callback with primitive return type", () => {
      const result = TypedefParamParser.parse("int (*)(int x, int y)");

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("int");
      expect(result!.params).toHaveLength(2);

      expect(result!.params[0].isPointer).toBe(false);
      expect(result!.params[0].baseType).toBe("int");

      expect(result!.params[1].isPointer).toBe(false);
      expect(result!.params[1].baseType).toBe("int");
    });

    it("should return null for invalid typedef", () => {
      expect(TypedefParamParser.parse("not a typedef")).toBeNull();
      expect(TypedefParamParser.parse("void foo()")).toBeNull();
      expect(TypedefParamParser.parse("")).toBeNull();
    });

    it("should handle mixed pointer and value params", () => {
      const result = TypedefParamParser.parse(
        "void (*)(Point* p, int count, Rect r)",
      );

      expect(result).not.toBeNull();
      expect(result!.params).toHaveLength(3);

      expect(result!.params[0].isPointer).toBe(true);
      expect(result!.params[0].baseType).toBe("Point");

      expect(result!.params[1].isPointer).toBe(false);
      expect(result!.params[1].baseType).toBe("int");

      expect(result!.params[2].isPointer).toBe(false);
      expect(result!.params[2].baseType).toBe("Rect");
    });

    it("should parse callback with nested function pointer param", () => {
      // Nested function pointer: void (*)(void (*)(int))
      const result = TypedefParamParser.parse("void (*)(void (*)(int))");

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("void");
      expect(result!.params).toHaveLength(1);

      // The param is itself a function pointer
      expect(result!.params[0].type).toBe("void (*)(int)");
      expect(result!.params[0].isPointer).toBe(true); // Function pointers are pointers
    });

    it("should parse callback with deeply nested function pointer", () => {
      // Two levels of nesting: void (*)(void (*)(void (*)(int)))
      const result = TypedefParamParser.parse(
        "void (*)(void (*)(void (*)(int)))",
      );

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("void");
      expect(result!.params).toHaveLength(1);
      expect(result!.params[0].type).toBe("void (*)(void (*)(int))");
    });

    it("should parse callback with mixed nested and regular params", () => {
      // Mix of nested function pointer and regular params
      const result = TypedefParamParser.parse(
        "void (*)(int x, void (*)(int), char* str)",
      );

      expect(result).not.toBeNull();
      expect(result!.returnType).toBe("void");
      expect(result!.params).toHaveLength(3);

      expect(result!.params[0].baseType).toBe("int");
      expect(result!.params[0].isPointer).toBe(false);

      expect(result!.params[1].type).toBe("void (*)(int)");
      expect(result!.params[1].isPointer).toBe(true);

      expect(result!.params[2].baseType).toBe("char");
      expect(result!.params[2].isPointer).toBe(true);
    });
  });

  describe("isParamPointer", () => {
    it("should return true for pointer params", () => {
      const typedef = "void (*)(widget_t *, uint8_t *)";

      expect(TypedefParamParser.isParamPointer(typedef, 0)).toBe(true);
      expect(TypedefParamParser.isParamPointer(typedef, 1)).toBe(true);
    });

    it("should return false for value params", () => {
      const typedef = "void (*)(Point p, int count)";

      expect(TypedefParamParser.isParamPointer(typedef, 0)).toBe(false);
      expect(TypedefParamParser.isParamPointer(typedef, 1)).toBe(false);
    });

    it("should return null for out of bounds index", () => {
      const typedef = "void (*)(Point p)";

      expect(TypedefParamParser.isParamPointer(typedef, 1)).toBeNull();
      expect(TypedefParamParser.isParamPointer(typedef, 99)).toBeNull();
    });

    it("should return null for invalid typedef", () => {
      expect(TypedefParamParser.isParamPointer("invalid", 0)).toBeNull();
    });

    // #1609: the pointer is the value, and points to no object to be const
    it.each([
      "uint32_t (*source)(void)",
      "uint32_t (*)(void)",
      "char *(* const make)(int count)",
    ])("says nothing of a pointer to a function, %s", (parameter) => {
      expect(
        TypedefParamParser.isParamPointer(`void (*)(${parameter})`, 0),
      ).toBeNull();
    });

    it("keeps a pointer whose declarator has other parentheses", () => {
      const typedef =
        "void (*)(const Point *p __attribute__((unused)), int32_t (*rows)[4])";
      expect(TypedefParamParser.isParamPointer(typedef, 0)).toBe(true);
      expect(TypedefParamParser.isParamPointer(typedef, 1)).toBe(true);
    });
  });

  describe("isParamConst", () => {
    it("should return true for const params", () => {
      const typedef = "void (*)(const Point* p, const char* s)";

      expect(TypedefParamParser.isParamConst(typedef, 0)).toBe(true);
      expect(TypedefParamParser.isParamConst(typedef, 1)).toBe(true);
    });

    it("should return false for non-const params", () => {
      const typedef = "void (*)(Point* p, uint8_t* buf)";

      expect(TypedefParamParser.isParamConst(typedef, 0)).toBe(false);
      expect(TypedefParamParser.isParamConst(typedef, 1)).toBe(false);
    });

    // #1609: the const of what the pointer points to, the level before its
    // last `*`, where an array is the pointer C adjusts it to
    it.each([
      ["Dev *const *ports", true],
      ["Dev *const ports[2]", true],
      ["Dev **ports", false],
      ["Dev *ports[2]", false],
      ["const char **names", false],
      ["const char *names[2]", false],
      ["const char *const *names", true],
      ["uint8_t *const buffer", false],
      ["const uint8_t (*rows)[4]", true],
      ["const Point *p __attribute__((unused))", true],
    ])("reads %s as pointing to const: %s", (parameter, isConst) => {
      expect(TypedefParamParser.isParamConst(`void (*)(${parameter})`, 0)).toBe(
        isConst,
      );
    });

    it("should handle mixed const params", () => {
      const typedef = "void (*)(widget_t* w, const rect_t* area, uint8_t* buf)";

      expect(TypedefParamParser.isParamConst(typedef, 0)).toBe(false);
      expect(TypedefParamParser.isParamConst(typedef, 1)).toBe(true);
      expect(TypedefParamParser.isParamConst(typedef, 2)).toBe(false);
    });
  });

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
        { ...part, isArray: true, isFunctionPointer: false },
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
            isFunctionPointer,
          },
        ]);
      },
    );

    // A message names a type as C writes it with no name
    it.each([
      ["const char *text", "const char*"],
      ["char *const *texts", "char* const*"],
      ["const char *const texts[2]", "const char* const*"],
      ["const char (*rows)[8]", "const char (*)[8]"],
      ["uint8_t cube[2][3][4]", "uint8_t (*)[3][4]"],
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
