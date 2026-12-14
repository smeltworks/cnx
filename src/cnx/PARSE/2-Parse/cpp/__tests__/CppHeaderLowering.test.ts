/**
 * #2473 review: 1.2 records a class's member templates by the arguments they
 * take, so a call one of them can take is left unchecked.
 */
import { describe, it, expect } from "vitest";
import HeaderParser from "../../HeaderParser";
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
      { name: "m", type: "enum Mode", isConst: false, isArray: false },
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
      ["int* const*", false],
    ]);
  });

  it("reads an array parameter as the C lowering does", () => {
    expect(parametersOf(`${TYPES}void fill(byte_t data[4]);`, "fill")).toEqual([
      {
        name: "data",
        type: "byte_t",
        isConst: false,
        isArray: true,
        arrayDimensions: ["4"],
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
        arrayDimensions: ["2", "8"],
      },
    ]);
  });
});

describe("CppHeaderLowering parameters as C lowers them (#2745)", () => {
  // One reading of a parameter's declarator for both languages: each of these
  // is C and C++ alike, and lowers alike
  it.each([
    "void f(int (*make)(void));",
    "void f(int (*rows)[4]);",
    "void f(int (*)(char));",
    "void f(unsigned char data[4]);",
    "void f(const unsigned char[2][8]);",
    "void f(volatile int* p);",
    "void f(int** pp);",
    "void f(struct foo* c);",
    "void f(const struct foo c);",
    "void f(enum Mode m);",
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
    expect(baseTypeOf("enum Mode { A } mode;", "mode")).toBe("enum Mode");
    expect(baseTypeOf("enum { B, C } flag;", "flag")).toBe("enum {B,C}");
  });

  // NEGATIVE CONTROL: a type named without its definition is read as before
  it("keeps the name of a type the declaration only names", () => {
    expect(baseTypeOf("struct Point; Point corner;", "corner")).toBe("Point");
    expect(baseTypeOf("unsigned long count;", "count")).toBe("unsigned long");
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
