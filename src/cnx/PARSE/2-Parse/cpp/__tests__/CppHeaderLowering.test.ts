/**
 * #2473 review: 1.2 records a class's member templates by the arguments they
 * take, so a call one of them can take is left unchecked.
 */
import { describe, it, expect } from "vitest";
import HeaderParser from "../../HeaderParser";
import type ICppClassSyntax from "../../types/ICppClassSyntax";

function classOf(source: string): ICppClassSyntax {
  const syntax = HeaderParser.parseCpp(source).syntax;
  expect(syntax).not.toBeNull();
  const found: ICppClassSyntax[] = [];
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== "object") return;
    if ("templateMembers" in node) found.push(node as ICppClassSyntax);
    for (const value of Object.values(node)) walk(value);
  };
  walk(syntax);
  expect(found).toHaveLength(1);
  return found[0];
}

describe("CppHeaderLowering member templates", () => {
  it("records each parameter and its default", () => {
    const cls = classOf(
      "class W { public: template <typename T> void op(T a, int b = 0); };",
    );
    expect(cls.templateMembers).toEqual([
      { name: "op", parameters: [{}, { hasDefault: true }], isVariadic: false },
    ]);
  });

  it("records a template defined in the class", () => {
    const cls = classOf(
      "class W { public: template <typename T> void def(T a) { } };",
    );
    expect(cls.templateMembers).toEqual([
      { name: "def", parameters: [{}], isVariadic: false },
    ]);
  });

  it("reads a parameter pack as taking any call", () => {
    const cls = classOf(
      "class W { public: template <typename... Ts> void any(Ts... xs); };",
    );
    expect(cls.templateMembers).toEqual([
      { name: "any", parameters: [], isVariadic: true },
    ]);
  });

  it("reads a trailing return type as taking any call", () => {
    const cls = classOf(
      "class W { public: template <typename T> auto tr(T a) -> void; };",
    );
    expect(cls.templateMembers).toEqual([
      { name: "tr", parameters: [], isVariadic: true },
    ]);
  });

  it("records no member template for a plain method", () => {
    expect(
      classOf("class W { public: void op(int a); };").templateMembers,
    ).toEqual([]);
  });
});

describe("CppHeaderLowering class enums (#2510 review)", () => {
  it("records the enums a class body defines, and their enumerators", () => {
    const cls = classOf(
      "struct P { enum { N = 3, M } kind; enum class K { A }; int d[N]; };",
    );
    expect(cls.enums).toEqual([
      { name: null, baseType: null, isScoped: false, enumerators: ["N", "M"] },
      { name: "K", baseType: null, isScoped: true, enumerators: ["A"] },
    ]);
  });
});

describe("CppHeaderLowering a declaration's class with no name (#2602)", () => {
  function anonymous(source: string) {
    const syntax = HeaderParser.parseCpp(source).syntax;
    expect(syntax).not.toBeNull();
    const decl = syntax!.declarations[0];
    if (decl.kind !== "simple")
      throw new Error("expected a simple declaration");
    return decl.anonymous;
  }

  it.each([
    ["a variable", "struct { uint8_t a; uint8_t b; } loose;"],
    ["an array", "struct { uint8_t a; } rows[2];"],
    ["a typedef", "typedef struct { uint8_t a; } N;"],
  ])("names %s's type by the text a C header spells it with", (_, source) => {
    const found = anonymous(source);
    expect(found).not.toBeNull();
    expect(found!.name).toMatch(/^struct \{ uint8_t a; .*\}$/);
  });

  it("spells it as the C lowering does, so both read one name", () => {
    const cpp = anonymous("struct { uint8_t a; uint8_t b; } loose;");
    const c = HeaderParser.parseC("struct { uint8_t a; uint8_t b; } loose;")
      .syntax!.declarations[0];
    if (c.kind !== "declaration") throw new Error("expected a declaration");
    expect(cpp!.name).toBe(c.anonymous!.name);
  });

  it.each([
    ["a named class", "struct Tag { int a; } t;"],
    ["a scalar", "int x;"],
  ])("leaves %s null", (_, source) => {
    expect(anonymous(source)).toBeNull();
  });
});

describe("CppHeaderLowering a parameter's pointer qualifiers (Devin, #2746)", () => {
  function parametersOf(source: string): unknown[] {
    const syntax = HeaderParser.parseCpp(source).syntax;
    const found: unknown[][] = [];
    const walk = (node: unknown): void => {
      if (node === null || typeof node !== "object") return;
      if ("parameters" in node && "isVariadic" in node) {
        found.push((node as { parameters: unknown[] }).parameters);
      }
      for (const value of Object.values(node)) walk(value);
    };
    walk(syntax);
    expect(found).toHaveLength(1);
    return found[0];
  }

  it.each([
    ["Handler *const &slot", "Handler*", true],
    ["Handler *&slot", "Handler*", false],
    ["const Sensor &sensor", "Sensor", true],
    ["Sensor &sensor", "Sensor", false],
    // The pointer is not const, though what it points to is
    ["const uint8_t *&cursor", "uint8_t*", false],
  ])("records what %s binds to", (parameter, type, referencesConst) => {
    expect(parametersOf(`void f(${parameter});`)).toEqual([
      expect.objectContaining({
        type,
        isReference: true,
        ...(referencesConst && { referencesConst: true }),
      }),
    ]);
    if (!referencesConst) {
      expect(parametersOf(`void f(${parameter});`)[0]).not.toHaveProperty(
        "referencesConst",
      );
    }
  });

  it.each([
    ["Dev *const *slot", "Dev* const*"],
    ["Dev *volatile const *slot", "Dev* volatile const*"],
    ["Dev **slot", "Dev**"],
    // The last level's qualifier is the parameter's own copy's
    ["Dev *const slot", "Dev*"],
  ])("spells the qualifiers between the stars of %s", (parameter, type) => {
    expect(parametersOf(`void f(${parameter});`)).toEqual([
      expect.objectContaining({ type }),
    ]);
  });
});

describe("CppHeaderLowering a type specifier that names a class or enum (Devin, #2746)", () => {
  it.each([
    ["typedef struct Dev Dev;", "Dev"],
    ["typedef struct Tag Alias;", "Tag"],
    ["typedef class ns::Cls Cls;", "ns::Cls"],
    ["typedef enum Mode ModeAlias;", "Mode"],
    ["typedef struct gauge_tag { int level; } Gauge;", "gauge_tag"],
    ["typedef enum Level { LOW } LevelAlias;", "Level"],
    ["typedef struct ns::Box { int x; } BoxAlias;", "ns::Box"],
    // NEGATIVE CONTROL: no type specifier is C's implicit int
    ["typedef unsigned Count;", "unsigned"],
    // NEGATIVE CONTROL: an unnamed struct names nothing here
    ["typedef struct { int x; } Anon;", "int"],
  ])("reads %s as naming %s, not int", (source, baseType) => {
    const syntax = HeaderParser.parseCpp(source).syntax;
    expect(syntax?.declarations[0]).toMatchObject({
      isTypedef: true,
      baseType,
    });
  });
});
