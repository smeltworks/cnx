/**
 * #2473 review: 1.2 records a class's member templates by the arguments they
 * take, so a call one of them can take is left unchecked.
 */
import { describe, it, expect } from "vitest";
import HeaderParser from "../../HeaderParser";
import AnonymousStructName from "../../../../utils/AnonymousStructName";
import CallCount from "../../../../utils/__testUtils__/CallCount";
import type ICppClassSyntax from "../../types/ICppClassSyntax";
import type TCppDeclarationSyntax from "../../types/TCppDeclarationSyntax";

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

describe("CppHeaderLowering an unnamed member (#2766, #2913)", () => {
  function namedClass(source: string, name: string): ICppClassSyntax {
    const syntax = HeaderParser.parseCpp(source).syntax;
    expect(syntax).not.toBeNull();
    const found: ICppClassSyntax[] = [];
    const walk = (node: unknown): void => {
      if (node === null || typeof node !== "object") return;
      if ("templateMembers" in node && "name" in node && node.name === name) {
        found.push(node as ICppClassSyntax);
      }
      for (const value of Object.values(node)) walk(value);
    };
    walk(syntax);
    expect(found).toHaveLength(1);
    return found[0];
  }

  function memberNames(cls: ICppClassSyntax): (string | null)[] {
    return (cls.members ?? []).flatMap((member) =>
      member.kind === "declaration"
        ? member.declarators.map((declarator) => declarator.name)
        : [],
    );
  }

  it.each([
    [
      "a union before the named members",
      "union { int mosi; int data0; }; int sclk;",
      ["mosi", "data0", "sclk"],
    ],
    [
      "a union between named members",
      "int head; union { int low; int high; }; int tail;",
      ["head", "low", "high", "tail"],
    ],
    [
      "a struct inside a union",
      "union { struct { int lower; int upper; }; long both; }; int tail;",
      ["lower", "upper", "both", "tail"],
    ],
  ])("lists the members of %s where it stands", (_, body, expected) => {
    const cls = namedClass(`struct Outer { ${body} };`, "Outer");
    expect(memberNames(cls)).toEqual(expected);
    expect(cls.hasUnnamedMember).toBe(true);
  });

  it.each([
    [
      "a type the class declares inside itself",
      "struct Pins { int a; }; int b; int c;",
      ["b", "c"],
    ],
    [
      "a named member of a class with no name",
      "struct { int x; int y; } pair; int tail;",
      ["pair", "tail"],
    ],
  ])("reads %s as no unnamed member", (_, body, expected) => {
    const cls = namedClass(`struct Outer { ${body} };`, "Outer");
    expect(memberNames(cls)).toEqual(expected);
    expect(cls.hasUnnamedMember).toBe(false);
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

/** The parameters 1.2 lowers for the function or pointer named `name` */
function parametersOf(source: string, name: string): unknown {
  return parametersIn(HeaderParser.parseCpp(source).syntax, name);
}

function parametersIn(syntax: unknown, name: string): unknown {
  expect(syntax).not.toBeNull();
  const found: unknown[] = [];
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== "object") return;
    if (
      "name" in node &&
      node.name === name &&
      "parameters" in node &&
      Array.isArray(node.parameters)
    ) {
      found.push(node.parameters);
    }
    for (const value of Object.values(node)) walk(value);
  };
  walk(syntax);
  expect(found).toHaveLength(1);
  return found[0];
}

const TYPES =
  "typedef unsigned char byte_t; struct foo { int a; }; enum Mode { A };\n";

describe("CppHeaderLowering parameter types (#2095, #2745)", () => {
  it("reads the name after only `const` as the type: C++ [dcl.spec]/3", () => {
    expect(parametersOf(`${TYPES}void keep(const byte_t);`, "keep")).toEqual([
      { name: "", type: "byte_t", isConst: true, isArray: false },
    ]);
    expect(parametersOf(`${TYPES}void vol(volatile byte_t);`, "vol")).toEqual([
      {
        name: "",
        type: "byte_t",
        isConst: false,
        isArray: false,
        isVolatile: true,
      },
    ]);
  });

  it("reads the name after the type as the parameter's name", () => {
    expect(parametersOf(`${TYPES}void pass(byte_t);`, "pass")).toEqual([
      { name: "", type: "byte_t", isConst: false, isArray: false },
    ]);
    expect(
      parametersOf(`${TYPES}void named(const byte_t value);`, "named"),
    ).toEqual([
      { name: "value", type: "byte_t", isConst: true, isArray: false },
    ]);
    expect(
      parametersOf(`${TYPES}void wide(const unsigned long count);`, "wide"),
    ).toEqual([
      { name: "count", type: "unsigned long", isConst: true, isArray: false },
    ]);
  });

  it("keeps a default after an unnamed parameter", () => {
    expect(
      parametersOf(
        `${TYPES}void withDefault(const byte_t = 3);`,
        "withDefault",
      ),
    ).toEqual([
      {
        name: "",
        type: "byte_t",
        isConst: true,
        isArray: false,
        hasDefault: true,
      },
    ]);
  });

  it("spells an elaborated type as the C lowering does", () => {
    expect(parametersOf(`${TYPES}void g(struct foo c);`, "g")).toEqual([
      { name: "c", type: "foo", isConst: false, isArray: false },
    ]);
    expect(parametersOf(`${TYPES}void h(foo d);`, "h")).toEqual([
      { name: "d", type: "foo", isConst: false, isArray: false },
    ]);
    expect(parametersOf(`${TYPES}void p(struct foo* c);`, "p")).toEqual([
      { name: "c", type: "foo*", isConst: false, isArray: false },
    ]);
    expect(parametersOf(`${TYPES}void s(const struct foo);`, "s")).toEqual([
      { name: "", type: "foo", isConst: true, isArray: false },
    ]);
    expect(parametersOf(`${TYPES}void u(union un* x);`, "u")).toEqual([
      { name: "x", type: "un*", isConst: false, isArray: false },
    ]);
    expect(parametersOf(`${TYPES}void k(class foo& r);`, "k")).toEqual([
      {
        name: "r",
        type: "foo",
        isConst: false,
        isArray: false,
        isReference: true,
      },
    ]);
    expect(parametersOf(`${TYPES}void e(enum Mode m);`, "e")).toEqual([
      { name: "m", type: "Mode", isConst: false, isArray: false },
    ]);
    expect(parametersOf(`${TYPES}void n(struct outer::foo* c);`, "n")).toEqual([
      { name: "c", type: "outer::foo*", isConst: false, isArray: false },
    ]);
  });

  it("spells a typename specifier as the type it names", () => {
    expect(parametersOf(`${TYPES}void t(typename foo::inner y);`, "t")).toEqual(
      [{ name: "y", type: "foo::inner", isConst: false, isArray: false }],
    );
  });

  it("keeps a const between a parameter's pointers, as the C lowering does", () => {
    const lowered = parametersOf(
      `int first(const char *const *names, int *const *rows, char **out, char *const value, int *volatile const *spun);`,
      "first",
    ) as {
      type: string;
      isConst: boolean;
    }[];
    expect(lowered.map((p) => [p.type, p.isConst])).toEqual([
      ["char* const*", true],
      ["int* const*", false],
      ["char**", false],
      ["char*", false],
      ["int* volatile const*", false],
    ]);
  });

  it("reads an array parameter as the C lowering does", () => {
    expect(parametersOf(`${TYPES}void fill(byte_t data[4]);`, "fill")).toEqual([
      {
        name: "data",
        type: "byte_t",
        isConst: false,
        isArray: true,
        arrayDimensions: [4],
      },
    ]);
    expect(
      parametersOf(`${TYPES}void rows(const byte_t[2][8]);`, "rows"),
    ).toEqual([
      {
        name: "",
        type: "byte_t",
        isConst: true,
        isArray: true,
        arrayDimensions: [2, 8],
      },
    ]);
    // #1498 review: an element that is itself a const pointer
    expect(parametersOf(`void names(char *const named[2]);`, "names")).toEqual([
      {
        name: "named",
        type: "char*",
        isConst: false,
        isArray: true,
        arrayDimensions: [2],
        constPointerElement: true,
      },
    ]);
  });
});

describe("CppHeaderLowering parameters as C lowers them (#2745)", () => {
  // One reading of a parameter's declarator for both languages: each of these
  // is C and C++ alike, and lowers alike. A named enum is not: C++ names it
  // without its key (Devin, #2746)
  it.each([
    "void f(int (*make)(void));",
    "void f(int (*rows)[4]);",
    "void f(int (*)(char));",
    // #1498: a pointed-to function's list, its words apart
    "void f(void (*h)(unsigned int code));",
    "void f(void (* const k)(const char *t));",
    "void f(unsigned char data[4]);",
    "void f(const unsigned char[2][8]);",
    "void f(char *const names[2]);",
    "void f(const char *const[2]);",
    "void f(volatile int* p);",
    "void f(int** pp);",
    "void f(struct foo* c);",
    "void f(const struct foo c);",
  ])("lowers %s as C does", (declaration) => {
    const source = `struct foo { int a; }; enum Mode { A };\n${declaration}`;
    expect(parametersOf(source, "f")).toEqual(
      parametersIn(HeaderParser.parseC(source).syntax, "f"),
    );
  });
});

/** The base type 1.2 lowers for the declaration that declares `name` */
function baseTypeOf(source: string, name: string): unknown {
  const syntax = HeaderParser.parseCpp(source).syntax;
  expect(syntax).not.toBeNull();
  const found: unknown[] = [];
  const walk = (node: unknown): void => {
    if (node === null || typeof node !== "object") return;
    if (
      "kind" in node &&
      node.kind === "simple" &&
      "declarators" in node &&
      Array.isArray(node.declarators) &&
      node.declarators.some(
        (declarator: { name?: unknown }) => declarator.name === name,
      ) &&
      "baseType" in node
    ) {
      found.push(node.baseType);
    }
    for (const value of Object.values(node)) walk(value);
  };
  walk(syntax);
  expect(found).toHaveLength(1);
  return found[0];
}

describe("CppHeaderLowering declaration types (#2095)", () => {
  it("names a class or enum a declaration defines, as C names it", () => {
    expect(baseTypeOf("struct Point { int x; } origin;", "origin")).toBe(
      "Point",
    );
    expect(baseTypeOf("enum Mode { A } mode;", "mode")).toBe("Mode");
    expect(baseTypeOf("enum { B, C } flag;", "flag")).toBe("enum {B,C}");
  });

  // NEGATIVE CONTROL: a type named without its definition is read as before
  it("keeps the name of a type the declaration only names", () => {
    expect(baseTypeOf("struct Point; Point corner;", "corner")).toBe("Point");
    expect(baseTypeOf("unsigned long count;", "count")).toBe("unsigned long");
  });

  // getText() ran the two words of a template argument into one
  it("keeps the words of a template argument apart", () => {
    expect(baseTypeOf("std::vector<unsigned long> items;", "items")).toBe(
      "std::vector<unsigned long>",
    );
    expect(
      baseTypeOf("extern decltype(sizeof(unsigned long)) total;", "total"),
    ).toBe("decltype(sizeof(unsigned long))");
  });
});

/** Every declaration of one kind a header lowers to, namespaces walked */
function declarationsOf<TKind extends TCppDeclarationSyntax["kind"]>(
  source: string,
  kind: TKind,
): Extract<TCppDeclarationSyntax, { kind: TKind }>[] {
  const syntax = HeaderParser.parseCpp(source).syntax;
  expect(syntax).not.toBeNull();
  const found: Extract<TCppDeclarationSyntax, { kind: TKind }>[] = [];
  const walk = (declarations: readonly TCppDeclarationSyntax[]): void => {
    for (const declaration of declarations) {
      if (declaration.kind === kind) {
        found.push(
          declaration as Extract<TCppDeclarationSyntax, { kind: TKind }>,
        );
      }
      if (declaration.kind === "namespace") walk(declaration.declarations);
    }
  };
  walk(syntax!.declarations);
  return found;
}

describe("CppHeaderLowering pointer typedefs (#2541)", () => {
  it("reads an alias behind pointers alone as the pointer, its const apart", () => {
    const aliases = declarationsOf(
      `using bytes_t = uint8_t*;
       using const_bytes_t = const uint8_t*;
       using cells_t = unsigned char**;
       using plain_t = int;`,
      "alias",
    );
    expect(
      aliases.map((alias) => [alias.name, alias.type, alias.isConst]),
    ).toEqual([
      ["bytes_t", "uint8_t*", false],
      ["const_bytes_t", "uint8_t*", true],
      ["cells_t", "unsigned char**", false],
      ["plain_t", "int", false],
    ]);
  });

  // Review of #2745: an alias is read as the typedef that spells it is
  // (`DeclaratorTypes.typedefType`), a const between stars kept in the type
  // and the last star's own const on `isConstPointer`
  it("reads an alias's pointer levels as a typedef of them reads them", () => {
    const aliases = declarationsOf(
      `using names_t = char* const*;
       using fixed_t = char* const;
       using point_t = struct Point;
       using item_t = typename Holder::item;
       using fixed_byte_t = const uint8_t;`,
      "alias",
    );
    expect(
      aliases.map((alias) => [
        alias.name,
        alias.type,
        alias.isConst,
        alias.isConstPointer,
      ]),
    ).toEqual([
      ["names_t", "char* const*", false, false],
      ["fixed_t", "char*", false, true],
      ["point_t", "Point", false, false],
      ["item_t", "Holder::item", false, false],
      ["fixed_byte_t", "uint8_t", true, false],
    ]);
  });

  // NEGATIVE CONTROL: a declarator other than pointers names no type here
  it("names no type behind a pointer to a function or an array", () => {
    const aliases = declarationsOf(
      `using handler_t = int (*)(int);
       using row_t = int[4];`,
      "alias",
    );
    expect(aliases.map((alias) => [alias.name, alias.type])).toEqual([
      ["handler_t", null],
      ["row_t", null],
    ]);
  });

  it("keeps a declaration's const apart from its base type", () => {
    const [fixed, plain] = declarationsOf(
      `typedef const bytes_t fixed_t;
       typedef bytes_t again_t;`,
      "simple",
    );
    expect([fixed.baseType, fixed.isConst]).toEqual(["bytes_t", true]);
    expect([plain.baseType, plain.isConst]).toEqual(["bytes_t", false]);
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

  it.each([
    ["named members alone", "struct { uint8_t a; uint8_t b; } loose;"],
    ["a union", "union { uint8_t a; uint8_t b; } loose;"],
    [
      "an unnamed union member",
      "struct { union { uint8_t a; uint8_t b; }; uint8_t c; } loose;",
    ],
    [
      "an unnamed struct member",
      "struct { uint8_t a; struct { uint8_t b; uint8_t c; }; } loose;",
    ],
    [
      "an unnamed struct inside an unnamed union",
      "struct { union { struct { uint8_t a; uint8_t b; }; uint8_t c; }; } loose;",
    ],
  ])("spells a class of %s as the C lowering does", (_, source) => {
    const cpp = anonymous(source);
    const c = HeaderParser.parseC(source).syntax!.declarations[0];
    if (c.kind !== "declaration") throw new Error("expected a declaration");
    expect(cpp!.name).toBe(c.anonymous!.name);
  });

  it("names an unnamed member by its own text, apart from its fields (#2766 review)", () => {
    const plain = anonymous("struct { uint8_t a; uint8_t b; } plain;");
    const overlay = anonymous(
      "struct { union { uint8_t a; uint8_t b; }; } overlay;",
    );
    expect(overlay!.name).toBe("struct { union { uint8_t a; uint8_t b; }; }");
    expect(plain!.name).toBe("struct { uint8_t a; uint8_t b; }");
    expect(overlay!.class.members?.map((member) => member.kind)).toEqual(
      plain!.class.members?.map((member) => member.kind),
    );
  });

  it.each([
    ["a named class", "struct Tag { int a; } t;"],
    ["a scalar", "int x;"],
  ])("leaves %s null", (_, source) => {
    expect(anonymous(source)).toBeNull();
  });

  it("lowers the class once, for its name and for the declaration's specifiers (#2766 review)", () => {
    const decl = HeaderParser.parseCpp("struct { uint8_t a; } loose;").syntax!
      .declarations[0];
    if (decl.kind !== "simple")
      throw new Error("expected a simple declaration");
    expect(decl.typeSpecifiers).toEqual([
      { kind: "class", class: decl.anonymous!.class },
    ]);
    const specifier = decl.typeSpecifiers[0];
    if (specifier.kind !== "class") throw new Error("expected a class");
    expect(specifier.class).toBe(decl.anonymous!.class);
  });

  // Lowered twice at each level, the 12 classes would be named 4095 times
  it("lowers each nested class with no name once, however deep (#2766 review)", () => {
    const depth = 12;
    let source = "uint8_t x;";
    for (let level = 0; level < depth; level += 1) {
      source = `struct { ${source} } inner;`;
    }
    const { result, calls } = CallCount.during(
      () => anonymous(source),
      AnonymousStructName,
      ["spell"],
    );
    expect(result!.name).toBe(
      `${"struct { ".repeat(depth)}uint8_t x; ${"} inner; ".repeat(depth - 1)}}`,
    );
    expect(calls).toBe(depth);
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

  // #2768 review: `T&` and `T&&` declare two functions, so the kind is kept
  it("tells a `T&&` from a `T&`", () => {
    expect(parametersOf("void f(uint8_t &&spare);")).toEqual([
      {
        name: "spare",
        type: "uint8_t",
        isConst: false,
        isArray: false,
        isReference: true,
        isRvalueReference: true,
      },
    ]);
    // CONTROL: a `T&` is no `T&&`
    expect(parametersOf("void f(uint8_t &held);")[0]).not.toHaveProperty(
      "isRvalueReference",
    );
  });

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
