/**
 * 1.2's C header lowering (#1991): what 1.3 reads instead of the tree.
 */
import { describe, it, expect } from "vitest";
import HeaderParser from "../../HeaderParser";
import type ICStructSyntax from "../../types/ICStructSyntax";
import type TCExternalDeclarationSyntax from "../../types/TCExternalDeclarationSyntax";

function declarations(source: string): readonly TCExternalDeclarationSyntax[] {
  const syntax = HeaderParser.parseC(source).syntax;
  expect(syntax).not.toBeNull();
  return syntax!.declarations;
}

/** What a header declares, each with its members, wherever it stands */
function declared(source: string): unknown[] {
  return declarations(source).map((decl) =>
    decl.kind === "declaration"
      ? {
          specifiers: decl.typeSpecifiers.map(({ text }) => text),
          fields: decl.struct?.fields.map((field) => [
            field.declarator.name,
            field.type,
          ]),
          members: decl.enum?.members.map(({ name }) => name),
          names: decl.declarators?.map(({ name }) => name),
        }
      : decl.declarator?.name,
  );
}

function struct(source: string): ICStructSyntax {
  const decl = declarations(source)[0];
  if (decl.kind !== "declaration" || !decl.struct) {
    throw new Error("expected a struct declaration");
  }
  return decl.struct;
}

describe("CHeaderLowering", () => {
  describe("field types", () => {
    it("lowers a simple field type", () => {
      expect(struct(`struct Test { int value; };`).fields[0].type).toBe("int");
    });

    it("joins a multi-word field type with spaces", () => {
      expect(
        struct(`struct Test { unsigned int count; };`).fields[0].type,
      ).toBe("unsigned int");
    });

    it("rebuilds an anonymous struct field type with spacing (#875)", () => {
      const type = struct(`typedef struct {
        int value;
        struct {
            unsigned int flag_a: 1;
            unsigned int flag_b: 1;
        } flags;
      } config_t;`).fields[1].type;
      expect(type).toContain("struct {");
      expect(type).toContain("unsigned int flag_a : 1;");
      expect(type).toContain("unsigned int flag_b : 1;");
    });

    it("rebuilds an anonymous union field type with the union keyword", () => {
      const type = struct(`typedef struct {
        union {
            int as_int;
            float as_float;
        } value;
      } variant_t;`).fields[0].type;
      expect(type).toContain("union {");
      expect(type).toContain("int as_int;");
      expect(type).toContain("float as_float;");
    });
  });

  describe("bit-fields (#1975 review)", () => {
    it("names each bit-field of a typedef-named type", () => {
      const fields = struct(
        `typedef struct { uint32_t a : 3, b : 5; } BF;`,
      ).fields;
      expect(fields.map((f) => [f.declarator.name, f.type])).toEqual([
        ["a", "uint32_t"],
        ["b", "uint32_t"],
      ]);
    });

    // #1975 review (owner ruling): `.type_bit_length` is the declared width
    it("records a bit-field's declared width, or its text", () => {
      const fields = struct(
        `typedef struct { uint32_t a : 3, b : W; uint8_t c; } BF;`,
      ).fields;
      expect(fields.map((f) => f.declarator.bitWidth)).toEqual([
        3,
        "W",
        undefined,
      ]);
    });

    it("marks a struct that has a bit-field, named or not", () => {
      expect(struct(`struct S { uint8_t x; uint8_t : 3; };`).hasBitField).toBe(
        true,
      );
      expect(struct(`struct S { uint8_t x; uint8_t y; };`).hasBitField).toBe(
        false,
      );
    });

    // The grammar reads the name in only the first declarator: an unnamed
    // bit-field after it is padding, and gave `a` its width
    it("names only the first declarator by the misread name", () => {
      const fields = struct(
        `typedef struct { uint8_t a : 3, : 4; uint8_t c; } P;`,
      ).fields;
      expect(
        fields.map((f) => [f.declarator.name, f.declarator.bitWidth]),
      ).toEqual([
        ["a", 3],
        ["c", undefined],
      ]);
    });

    // A named first declarator means no name was misread: `uint32_t` is a
    // second type specifier, not the field's name
    it("keeps both type names of a field with a named declarator", () => {
      const field = struct(`typedef struct { __IO uint32_t CR; } R;`).fields[0];
      expect([field.declarator.name, field.type]).toEqual([
        "CR",
        "__IO uint32_t",
      ]);
    });

    // NEGATIVE CONTROL: a lone typedef name is the field's type, not its name
    it("keeps a field's typedef name as its type", () => {
      const field = struct(`struct S { uint32_t a; };`).fields[0];
      expect([field.declarator.name, field.type]).toEqual(["a", "uint32_t"]);
    });
  });

  // C11 6.7.2p2: a typedef name is a declaration's only type specifier, so
  // the name after one is its declarator (#2745)
  describe("typedef names", () => {
    const declarator = (source: string) => {
      const decl = declarations(source)[0];
      if (decl.kind !== "declaration") throw new Error("not a declaration");
      return {
        types: decl.typeSpecifiers.map((spec) => spec.text),
        name: decl.declarators?.[0]?.name ?? null,
        parameters: decl.declarators?.[0]?.parameters?.map((p) => p.type),
      };
    };

    it("declares a function whose one parameter is a typedef name", () => {
      expect(declarator(`void note(uint8_t);`)).toEqual({
        types: ["void"],
        name: "note",
        parameters: ["uint8_t"],
      });
      expect(declarator(`reading_t scaled(reading_t);`)).toEqual({
        types: ["reading_t"],
        name: "scaled",
        parameters: ["reading_t"],
      });
    });

    it("declares a function whose one parameter is a macro", () => {
      expect(declarator(`int hand_value(HAND_ARGS);`)).toEqual({
        types: ["int"],
        name: "hand_value",
        parameters: ["HAND_ARGS"],
      });
    });

    it("declares the name after a typedef's type", () => {
      expect(declarator(`typedef unsigned int my_uint;`)).toMatchObject({
        types: ["unsigned", "int"],
        name: "my_uint",
      });
    });

    // NEGATIVE CONTROL: a name before the type is still a specifier
    it("keeps a macro before the type among the specifiers", () => {
      expect(declarator(`EXPORT int foo(void);`)).toEqual({
        types: ["EXPORT", "int"],
        name: "foo",
        parameters: [],
      });
    });

    // C89's implicit int: the specifiers have no type at all
    it("reads a declaration with no type as C89 reads it", () => {
      expect(declarator(`extern baz(void);`)).toEqual({
        types: [],
        name: "baz",
        parameters: [],
      });
      expect(declarator(`static counter;`)).toMatchObject({
        types: [],
        name: "counter",
      });
      const definition = declarations(`static legacy(void) { return 1; }`)[0];
      expect(definition.kind).toBe("functionDefinition");
    });

    // With no type, the other specifiers are all it has: `typedef handle;` is
    // C89's `typedef int handle;`, not a variable named `handle`
    it("keeps the storage class and qualifiers of a declaration with no type", () => {
      expect(declarations(`typedef handle;`)[0]).toMatchObject({
        kind: "declaration",
        isTypedef: true,
        isExtern: false,
      });
      expect(declarations(`extern const volatile limit;`)[0]).toMatchObject({
        kind: "declaration",
        isTypedef: false,
        isExtern: true,
        isConst: true,
        isVolatile: true,
      });
    });

    // NEGATIVE CONTROL: a declaration that cannot have a declarator keeps none
    it("leaves a lone name or a tag without a declarator", () => {
      expect(declarator(`SOME_MACRO;`)).toMatchObject({
        types: ["SOME_MACRO"],
        name: null,
      });
      expect(declarator(`struct S;`)).toMatchObject({ name: null });
    });
  });

  describe("members its fields do not list", () => {
    // A member the header's text shows without its name: the struct's
    // fields are then not all of its members (E0963), and do not sum to its
    // length
    it.each([
      ["a member with no name", "int kind; union { int i; float f; };"],
      ["a macro written as a declaration", "HEADER_FIELDS; int value;"],
      ["a macro beside a builtin type", "TRACE_FIELD int count;"],
      ["a macro beside a typedef name", "TRACE_FIELD uint32_t count;"],
    ])("marks %s", (_, body) => {
      expect(struct(`typedef struct { ${body} } R;`).hasUnrecordedMember).toBe(
        true,
      );
    });

    it.each([
      ["plain fields", "int a; unsigned int b; volatile long long c;"],
      ["a bit-field the grammar reads as a second type", "uint32_t a : 3;"],
      ["bit-fields in one declaration", "uint32_t a : 3, b : 4;"],
      ["a bit-field before padding", "uint8_t a : 3, : 4;"],
      ["an unnamed bit-field", "int a; int : 3;"],
      ["a static assertion", 'int a; _Static_assert(1, "x");'],
      [
        "a named struct and enum member",
        "struct { int x; } r; enum { ONE } k;",
      ],
      ["a qualified typedef name", "const uint32_t a;"],
    ])("leaves %s recorded", (_, body) => {
      expect(struct(`typedef struct { ${body} } R;`).hasUnrecordedMember).toBe(
        false,
      );
    });
  });

  describe("an unnamed struct or union member (#2766)", () => {
    function names(body: string): (string | null)[] {
      return struct(`typedef struct { ${body} } R;`).fields.map(
        (field) => field.declarator.name,
      );
    }

    it.each([
      [
        "a union before the named fields",
        "union { int mosi; int data0; }; int sclk;",
        ["mosi", "data0", "sclk"],
      ],
      [
        "a union between named fields",
        "int head; union { int low; int high; }; int tail;",
        ["head", "low", "high", "tail"],
      ],
      [
        "a struct",
        "int head; struct { int first; int second; }; int tail;",
        ["head", "first", "second", "tail"],
      ],
      [
        "a struct inside a union",
        "union { struct { int lower; int upper; }; long both; }; int tail;",
        ["lower", "upper", "both", "tail"],
      ],
    ])("lists the members of %s where it stands", (_, body, expected) => {
      expect(names(body)).toEqual(expected);
      expect(struct(`typedef struct { ${body} } R;`).hasUnrecordedMember).toBe(
        true,
      );
    });

    it("keeps each listed member's type and bit width", () => {
      const fields = struct(
        "typedef struct { struct { uint32_t on : 1; uint32_t mode : 3; }; } R;",
      ).fields;
      expect(fields.map((field) => field.type)).toEqual([
        "uint32_t",
        "uint32_t",
      ]);
      expect(fields.map((field) => field.declarator.bitWidth)).toEqual([1, 3]);
    });

    it.each([
      [
        "a named member of a struct with no tag",
        "struct { int x; int y; } r; int tail;",
        ["r", "tail"],
      ],
      [
        "a macro written as a declaration",
        "HEADER_FIELDS; int value;",
        ["value"],
      ],
      [
        "a tagged struct with no declarator",
        "struct Inner { int x; }; int value;",
        ["value"],
      ],
    ])("lists no member of %s", (_, body, expected) => {
      expect(names(body)).toEqual(expected);
    });
  });

  describe("a declaration's struct with no name (#2602)", () => {
    function anonymous(source: string) {
      const decl = declarations(source)[0];
      if (decl.kind !== "declaration") {
        throw new Error("expected a declaration");
      }
      return decl.anonymous;
    }

    it.each([
      ["a variable", "extern struct { uint8_t a; } loose;"],
      ["an array", "struct { uint8_t a; } rows[2];"],
      ["a union", "union { uint8_t a; uint16_t w; } either;"],
      [
        "a typedef, which 1.3 leaves to its own path",
        "typedef struct { int a; } N;",
      ],
    ])("names %s's type by its text, with its fields", (_, source) => {
      const found = anonymous(source);
      expect(found).not.toBeNull();
      expect(found!.name).toMatch(/^(?:struct|union) \{ .* \}$/);
      expect(found!.struct.fields[0].declarator.name).toBe("a");
    });

    it("spells the text a member's type of the same struct spells", () => {
      const variable = anonymous("struct { uint8_t a; uint8_t b; } loose;");
      const member = struct(
        "typedef struct { struct { uint8_t a; uint8_t b; } m; } H;",
      ).fields[0].type;
      expect(variable!.name).toBe(member);
    });

    it.each([
      ["a tagged struct with a body", "struct Tag { int a; } t;"],
      ["a tagged struct with no body", "struct Tag t;"],
      ["a scalar", "int x;"],
    ])("leaves %s null", (_, source) => {
      expect(anonymous(source)).toBeNull();
    });
  });

  describe("declarators", () => {
    it("counts pointer depth and keeps the name", () => {
      const decl = declarations(`int **pp;`)[0];
      expect(
        decl.kind === "declaration" && decl.declarators?.[0],
      ).toMatchObject({
        name: "pp",
        hasPointer: true,
        pointerLevels: [[], []],
        isFunction: false,
        functionPointerParams: null,
      });
    });

    it("records what follows each of a declarator's `*`s", () => {
      const decl = declarations(`int *const *volatile pp, *p;`)[0];
      expect(
        decl.kind === "declaration" &&
          decl.declarators?.map((d) => d.pointerLevels),
      ).toEqual([[["const"], ["volatile"]], [[]]]);
    });

    it("records a function pointer's parameter list as written", () => {
      const decl = declarations(`typedef void (*cb_t)(int, char *);`)[0];
      expect(
        decl.kind === "declaration" && decl.declarators?.[0],
      ).toMatchObject({
        name: "cb_t",
        isFunction: true,
        functionPointerParams: "int,char*",
      });
    });

    it.each([
      ["one group", "typedef void ((*cb_t))(void *);", "void*"],
      ["two groups", "typedef void (((*cb_t)))(void *);", "void*"],
      ["a function type in a group", "typedef void (cb_t)(void *);", null],
    ])(
      "reads a pointer through parentheses that only group it: %s",
      (_, source, parameters) => {
        // Devin (#2746): `((*cb_t))` read as a function type was E0962
        const decl = declarations(source)[0];
        expect(
          decl.kind === "declaration" && decl.declarators?.[0],
        ).toMatchObject({
          name: "cb_t",
          isFunction: true,
          functionPointerParams: parameters,
        });
      },
    );

    it("keeps a function pointer's parameter words apart", () => {
      // #2348 review: `charconst` would read as a type of that name
      const decl = declarations(`void (*g)(char const *text);`)[0];
      expect(
        decl.kind === "declaration" && decl.declarators?.[0],
      ).toMatchObject({ functionPointerParams: "char const*text" });
    });

    it.each([
      ["Dev *const *slot", "Dev* const*"],
      ["Dev *__const *slot", "Dev* const*"],
      ["Dev *volatile *restrict *slot", "Dev* volatile**"],
      ["Dev **slot", "Dev**"],
      ["Dev *const slot", "Dev*"],
      ["Dev *const *", "Dev* const*"],
    ])(
      "spells the qualifiers between the stars of %s (Devin, #2746)",
      (parameter, type) => {
        const decl = declarations(`void f(${parameter});`)[0];
        expect(
          decl.kind === "declaration" && decl.declarators?.[0]?.parameters,
        ).toEqual([expect.objectContaining({ type })]);
      },
    );

    it("lowers a prototype's parameters", () => {
      const decl = declarations(`int add(const int a, int b[]);`)[0];
      expect(
        decl.kind === "declaration" && decl.declarators?.[0]?.parameters,
      ).toEqual([
        { name: "a", type: "int", isConst: true, isArray: false },
        {
          name: "b",
          type: "int",
          isConst: false,
          isArray: true,
          arrayDimensions: [""],
        },
      ]);
    });

    /** What the lowering says a header's first declarator takes */
    const taken = (source: string) => {
      const decl = declarations(source)[0];
      const declarator =
        decl.kind === "functionDefinition"
          ? decl.declarator
          : decl.kind === "declaration" && decl.declarators?.[0];
      if (!declarator) throw new Error("expected a declarator");
      return {
        name: declarator.name,
        list: declarator.functionPointerParams ?? declarator.functionParams,
        parameters: declarator.parameters.map(({ name }) => name),
        isUnprototyped: declarator.isUnprototyped === true,
      };
    };

    it.each([
      // `__typeof__` is a spelling the grammar does not know. Recovery keeps
      // what stands before it, which reads as a shorter list
      ["the first parameter", "int f(__typeof__(int) a, int b);", []],
      ["the last one", "int f(int a, __typeof__(int) b);", ["a"]],
      [
        "a definition's",
        "static int f(int a, __typeof__(int) b) { return a; }",
        ["a"],
      ],
      ["what it skipped in the list", "int f(int a, int b = 3);", ["a", "b"]],
      // GNU C declares `n` ahead of the list, for the array to name
      [
        "what follows a forward declaration",
        "int f(int n; const int values[n], int n);",
        ["n"],
      ],
      [
        "a list inside it",
        "int f(int a, int (*each)(int n; int values[n], int n), int c);",
        ["a", "each"],
      ],
    ])(
      "reads no list where it could not read %s",
      (_which, source, parameters) => {
        expect(taken(source)).toEqual({
          name: "f",
          list: null,
          parameters,
          isUnprototyped: false,
        });
      },
    );

    it("leaves the list of a pointer it could not read open, as C's `()`", () => {
      const list = "(int a, __typeof__(int) b)";
      expect(taken(`extern int (*f)${list};`)).toMatchObject({ list: "" });
      expect(taken(`typedef int (*f)${list};`)).toMatchObject({ list: "" });
    });

    it("reads a list that holds an attribute with nothing in it", () => {
      expect(
        taken("int f(int a __attribute__(()), int b) __attribute__(());"),
      ).toMatchObject({ parameters: ["a", "b"], isUnprototyped: false });
      expect(
        taken("int f(int a __attribute__(()), int b);").list,
      ).not.toBeNull();
    });

    it.each([
      "int f(a, b) int a; int b; { return a + b; }",
      "int f(a, b) int a, b; { return a + b; }",
      // a parameter that is not declared is an `int`
      "int f(b, a) int a; { return a + b; }",
      "int f(cfg, count) cfg_t *cfg; int count; { return cfg->rate; }",
      "int f(cfg) cfg_t cfg; { return cfg.rate; }",
      "int f(each) int (*each)(int code); { return each(1); }",
    ])("reads an old-style definition as C's `f()`: %s", (source) => {
      expect(taken(source)).toEqual({
        name: "f",
        list: "",
        parameters: [],
        isUnprototyped: true,
      });
    });

    it.each([
      ["a parameter", "int f(int code) PLACED;", "int code", ["code"]],
      ["none", "int f(void) PLACED;", "void", []],
      ["an unnamed one", "int f(size_t) PLACED;", "size_t", [""]],
      ["two unnamed", "int f(size_t, cfg_t) PLACED;", "size_t,cfg_t", ["", ""]],
      ["a pointer", "void f(cfg_t *cfg) PLACED;", "cfg_t*cfg", ["cfg"]],
      [
        "a definition's",
        "static inline int f(int *out) PLACED { return *out; }",
        "int*out",
        ["out"],
      ],
    ])(
      "keeps a prototype with a macro behind it, which declares nothing: %s",
      (_which, source, list, parameters) => {
        // The parser reads the macro as an old-style parameter's declaration,
        // up to the next body
        expect(
          taken(`${source}\nstatic inline int g(int a) { return a; }`),
        ).toEqual({ name: "f", list, parameters, isUnprototyped: false });
      },
    );

    it("keeps a definition's prototype", () => {
      expect(taken("int f(int a, int b) { return a + b; }")).toEqual({
        name: "f",
        list: "int a,int b",
        parameters: ["a", "b"],
        isUnprototyped: false,
      });
    });

    it("keeps a const between a parameter's pointers", () => {
      // `const char *const *names`: the callee may not store a `char*` through
      // `names`. The leading `const` is the parameter's `isConst`, and the last
      // pointer's own says nothing to a caller, which passes a copy of it
      const named = declarations(
        `int first(const char *const *names, int *const *rows, char **out, char *const value, int *volatile const *spun);`,
      )[0];
      expect(
        named.kind === "declaration" &&
          named.declarators?.[0]?.parameters?.map((p) => [p.type, p.isConst]),
      ).toEqual([
        ["char* const*", true],
        ["int* const*", false],
        ["char**", false],
        ["char*", false],
        ["int* volatile const*", false],
      ]);
      const unnamed = declarations(`int count(const char *const *);`)[0];
      expect(
        unnamed.kind === "declaration" &&
          unnamed.declarators?.[0]?.parameters?.map((p) => p.type),
      ).toEqual(["char* const*"]);
    });

    // #1498 review: C reads an array parameter as a pointer to its element
    // (C11 6.7.6.3p7), so the `const` after its last `*` is each element's
    // own, which `type` leaves out
    it("records an array element that is itself a const pointer", () => {
      const lowered = declarations(
        `void names(char *const named[2], const char *read[2], const char *const both[], char *const *plain, char *const[4]);`,
      )[0];
      expect(
        lowered.kind === "declaration" &&
          lowered.declarators?.[0]?.parameters?.map((p) => [
            p.type,
            p.isConst,
            p.constPointerElement,
          ]),
      ).toEqual([
        ["char*", false, true],
        ["char*", true, undefined],
        ["char*", true, true],
        ["char* const*", false, undefined],
        ["char*", false, true],
      ]);
    });

    it("keeps each array dimension and marks a nested declarator (#1619)", () => {
      const lowered = declarations(
        `void grid(const unsigned char g[4][8], int (*f)(void), int (*)[4], int[2][3]);`,
      )[0];
      expect(
        lowered.kind === "declaration" &&
          lowered.declarators?.[0]?.parameters?.map((p) => [
            p.arrayDimensions,
            p.isNestedDeclarator,
          ]),
      ).toEqual([
        [[4, 8], undefined],
        [undefined, true],
        // `(*)[4]` is `[][4]` (C11 6.7.6.3p7), the rows' sizes after one
        // nothing writes (#1498 review)
        [["", 4], true],
        [[2, 3], undefined],
      ]);
    });

    it("keeps the list a pointer to a function points to, its words apart (#1498)", () => {
      const lowered = declarations(
        `void apply(void (*h)(uint32_t code), void (* const k)(const char *t), int (*)(unsigned int), int (**pp)(int));`,
      )[0];
      expect(
        lowered.kind === "declaration" &&
          lowered.declarators?.[0]?.parameters?.map(
            (p) => p.functionParameters,
          ),
      ).toEqual([
        "(uint32_t code)",
        "(const char*t)",
        "(unsigned int)",
        undefined,
      ]);
    });

    it("reads a pointer to an array as the array parameter it is (#1498 review)", () => {
      const lowered = declarations(
        `void rows(int (*const r)[2][8], int (**pp)[4], int (*p[2])[4]);`,
      )[0];
      expect(
        lowered.kind === "declaration" &&
          lowered.declarators?.[0]?.parameters?.map((p) => p.arrayDimensions),
      ).toEqual([["", 2, 8], undefined, undefined]);
    });

    it("reads each size of an array parameter as C reads it (#1498 review)", () => {
      const lowered = declarations(
        `void sizes(const char a[0x10], int b[010], int c[LEN], int d[]);`,
      )[0];
      expect(
        lowered.kind === "declaration" &&
          lowered.declarators?.[0]?.parameters?.map((p) => p.arrayDimensions),
      ).toEqual([[16], [8], ["LEN"], [""]]);
    });

    it("lowers a prototype's unnamed parameters, as newlib spells fgets", () => {
      const decl = declarations(
        `typedef struct F FILE;\nchar *fgets(char *restrict, int, FILE *restrict);\nint sum(const int[], int);`,
      );
      const parametersOf = (index: number) => {
        const entry = decl[index];
        return (
          entry.kind === "declaration" && entry.declarators?.[0]?.parameters
        );
      };
      expect(parametersOf(1)).toEqual([
        { name: "", type: "char*", isConst: false, isArray: false },
        { name: "", type: "int", isConst: false, isArray: false },
        { name: "", type: "FILE*", isConst: false, isArray: false },
      ]);
      expect(parametersOf(2)).toEqual([
        {
          name: "",
          type: "int",
          isConst: true,
          isArray: true,
          arrayDimensions: [""],
        },
        { name: "", type: "int", isConst: false, isArray: false },
      ]);
    });

    it.each([
      ["uint8_t scale(uint8_t);", "scale", false, ["uint8_t"]],
      ["void reset(level_t);", "reset", false, ["void"]],
      ["typedef uint8_t Fn(uint8_t);", "Fn", true, ["uint8_t"]],
    ])(
      "names the function in `%s`, which the grammar reads as a second type",
      (source, name, isTypedef, types) => {
        const decl = declarations(
          `typedef unsigned char uint8_t;\ntypedef int level_t;\n${source}`,
        )[2];
        expect(decl.kind).toBe("declaration");
        if (decl.kind !== "declaration") return;
        expect(decl.isTypedef).toBe(isTypedef);
        expect(decl.typeSpecifiers.map((spec) => spec.text)).toEqual(types);
        expect(decl.declarators).toHaveLength(1);
        expect(decl.declarators?.[0]).toMatchObject({
          name,
          isFunction: true,
          parameters: [
            {
              name: "",
              type: source.includes("level_t") ? "level_t" : "uint8_t",
              isConst: false,
              isArray: false,
            },
          ],
        });
      },
    );

    it.each([
      ["a parenthesized variable", "int (x);", "x", false],
      ["a named parameter", "uint8_t scale(uint8_t v);", "scale", true],
      ["two parameters", "uint8_t add(uint8_t, uint8_t);", "add", true],
    ])(
      "leaves %s as the grammar reads it",
      (_shape, source, name, isFunction) => {
        const decl = declarations(
          `typedef unsigned char uint8_t;\n${source}`,
        )[1];
        expect(
          decl.kind === "declaration" && decl.declarators?.[0],
        ).toMatchObject({ name, isFunction });
      },
    );

    it("lowers `(void)` as no parameters", () => {
      const decl = declarations(`int tick(void);`)[0];
      expect(
        decl.kind === "declaration" && decl.declarators?.[0]?.parameters,
      ).toEqual([]);
    });

    it("marks only a parameter list with no parameter types as unprototyped (#1619)", () => {
      const unprototyped = declarations(
        `void a();\nvoid b(void);\nvoid c(int x);\nint (*d)();\n`,
      ).map(
        (decl) =>
          decl.kind === "declaration" &&
          decl.declarators?.[0]?.isUnprototyped === true,
      );
      expect(unprototyped).toEqual([true, false, false, true]);
    });

    it("skips only a declarator error recovery left without its direct declarator", () => {
      const lowered = declarations(`void good(int a);\nint a, 8[2];\n`);
      const good = lowered[0];
      expect(good.kind === "declaration" && good.declarators?.[0]?.name).toBe(
        "good",
      );
    });

    it("leaves declarators null when the declaration has none", () => {
      const decl = declarations(`struct Point { int x; };`)[0];
      expect(decl.kind === "declaration" && decl.declarators).toBeNull();
    });
  });

  describe("a compiler's attribute", () => {
    it.each([
      ["before a struct's tag", "struct @ M { int a; int b; };"],
      ["before a struct that has no tag", "typedef struct @ { int a; } M;"],
      ["before a tag alone", "struct @ M; extern struct @ M m;"],
      ["before a union's tag", "union @ M { int a; int b; };"],
      ["before an enum's tag", "enum @ M { LOW, HIGH };"],
      ["before an enum that has no tag", "typedef enum @ { LOW } M;"],
      ["before an enum's tag alone", "struct S { enum @ M a; int b; };"],
      [
        "before a member with no name",
        "struct M { @ struct { int a; }; int b; };",
      ],
      ["before a member", "struct M { int a; @ int b; int c; };"],
      ["behind a member", "struct M { int a @; int b; };"],
      ["behind a struct's body", "struct M { int a; } @;"],
      ["behind a typedef's name", "typedef struct { int a; } M @;"],
      ["behind a prototype", "int first(int a) @;"],
    ])("%s hides nothing of the header", (_where, header) => {
      const rest = "\nint next(int value);";
      const plain = declared(header.replaceAll("@", "") + rest);

      expect(plain.at(-1)).toMatchObject({ names: ["next"] });
      for (const attribute of [
        "__attribute__((packed))",
        "__attribute__((packed, aligned(4)))",
        "__attribute__((packed)) __attribute__((aligned(4)))",
      ]) {
        expect(declared(header.replaceAll("@", attribute) + rest)).toEqual(
          plain,
        );
      }
    });
  });

  describe("inline assembly", () => {
    /** A struct and a prototype behind what is tested: what a header loses when its braces are misread */
    const rest = "\nstruct Reading { int value; };\nint next(int value);";
    const assemblyWords = ["asm", "__asm__", "__asm"];

    it.each([
      ["a statement", 'static inline void pause(void) { @("nop"); }'],
      [
        "a statement with operands",
        'static inline void pause(void) { @("" : : : "memory"); }',
      ],
      [
        "a volatile statement",
        'static inline void pause(void) { @ volatile("" : : : "memory"); }',
      ],
      [
        "a statement with each qualifier",
        'static inline void pause(void) { @ __volatile__("nop"); @ inline("nop"); @ volatile inline("nop"); }',
      ],
      [
        "a statement that jumps",
        'static inline void pause(void) { @ goto("jmp %l0" : : : : done); done: ; }',
      ],
      [
        "a statement with named operands",
        'static inline int pause(int in) { int out; @("mov %[in], %[out]" : [out] "=r"(out) : [in] "r"(in)); return out; }',
      ],
    ])("%s hides nothing of the header", (_what, header) => {
      const plain = declared(header.replaceAll(/@[^;]*;/g, ";") + rest);

      expect(plain).toEqual([
        "pause",
        expect.objectContaining({ fields: [["value", "int"]] }),
        expect.objectContaining({ names: ["next"] }),
      ]);
      for (const word of assemblyWords) {
        expect(declared(header.replaceAll("@", word) + rest)).toEqual(plain);
      }
    });

    it.each([
      ["a function", 'int first(int a) @("real_first");', "first"],
      ["a variable", 'extern int counter @("real_counter");', "counter"],
    ])(
      "a label behind %s hides nothing of the header",
      (_what, header, name) => {
        const plain = declared(header.replaceAll(/@\([^)]*\)/g, "") + rest);

        expect(plain[0]).toMatchObject({ names: [name] });
        expect(plain).toHaveLength(3);
        for (const word of assemblyWords) {
          expect(declared(header.replaceAll("@", word) + rest)).toEqual(plain);
        }
      },
    );

    it("assembly between declarations declares nothing and hides nothing", () => {
      const plain = declared("int first(int a);" + rest);

      expect(plain).toHaveLength(3);
      for (const word of assemblyWords) {
        expect(declared(`int first(int a);\n${word}("nop");` + rest)).toEqual(
          plain,
        );
      }
    });

    it.each([
      ["a variable", "extern int asmCount;", "asmCount"],
      ["a function", "int asm_version(void);", "asm_version"],
      ["a typedef", "typedef int asmWord;", "asmWord"],
    ])("%s whose name starts with asm is declared", (_what, header, name) => {
      const found = declared(header + rest);

      expect(found).toEqual([
        expect.objectContaining({ names: [name] }),
        expect.objectContaining({ fields: [["value", "int"]] }),
        expect.objectContaining({ names: ["next"] }),
      ]);
    });

    it.each([
      ["a variable", "extern unsigned asm;"],
      ["a function", "int asm(void);"],
      ["a typedef", "typedef int asm;"],
    ])("%s named asm, as C99 allows, is declared", (_what, header) => {
      expect(declared(header + rest)).toEqual([
        expect.objectContaining({ names: ["asm"] }),
        expect.objectContaining({ fields: [["value", "int"]] }),
        expect.objectContaining({ names: ["next"] }),
      ]);
    });

    it("a member named asm is a field", () => {
      expect(
        struct("struct Line { int asm; int after; };" + rest).fields.map(
          (field) => field.declarator.name,
        ),
      ).toEqual(["asm", "after"]);
    });

    it.each([
      ["a struct", "struct asm { int value; };", "asm"],
      ["a struct on the next line", "struct\nasm\n{ int value; };", "asm"],
      ["a union", "union asm { int value; };", "asm"],
      ["an enum", "enum asm { VALUE };", "enum asm"],
    ])(
      "%s with the tag asm is declared, not skipped",
      (_what, header, specifier) => {
        expect(declared(header + rest)).toEqual([
          expect.objectContaining({ specifiers: [specifier] }),
          expect.objectContaining({ fields: [["value", "int"]] }),
          expect.objectContaining({ names: ["next"] }),
        ]);
      },
    );

    it.each([
      ["a comment that ends in struct", "// Copy the struct\n"],
      ["a comment that ends in union", "/* one member of the union */ "],
      ["a directive that ends in enum", "#define KIND enum\n"],
    ])("a block of assembly behind %s is skipped", (_what, front) => {
      const block = "asm {\n    mov ax, bx ; copy from {source\n}";
      const header = `static inline void copy(void) {\n${front}${block}\n}`;

      expect(declared(header + rest)).toEqual(
        declared("static inline void copy(void) { }" + rest),
      );
    });

    it("a struct with the tag asm behind a comment is declared", () => {
      expect(declared("struct /* tag */ asm { int value; };" + rest)).toEqual([
        expect.objectContaining({ specifiers: ["asm"] }),
        expect.objectContaining({ fields: [["value", "int"]] }),
        expect.objectContaining({ names: ["next"] }),
      ]);
    });

    it("a label that is a macro hides nothing of the header", () => {
      const plain = declared("int first(int a);" + rest);

      expect(plain).toHaveLength(3);
      for (const word of assemblyWords) {
        expect(declared(`int first(int a) ${word}(LABEL);` + rest)).toEqual(
          plain,
        );
      }
    });

    it("a struct with the tag asm behind an attribute is declared", () => {
      expect(
        declared("struct __attribute__((packed)) asm { int value; };" + rest),
      ).toEqual([
        expect.objectContaining({ specifiers: ["asm"] }),
        expect.objectContaining({ fields: [["value", "int"]] }),
        expect.objectContaining({ names: ["next"] }),
      ]);
    });

    it("a type named asm in front of a qualifier declares what follows it", () => {
      expect(
        declared(
          "typedef unsigned char asm;\nasm volatile read_value(void);" + rest,
        ),
      ).toEqual([
        expect.objectContaining({ names: ["asm"] }),
        expect.objectContaining({ names: ["read_value"] }),
        expect.objectContaining({ fields: [["value", "int"]] }),
        expect.objectContaining({ names: ["next"] }),
      ]);
    });

    it("a type named asm in front of a qualifier and a bracket declares what is in it", () => {
      expect(
        declared(
          "typedef unsigned char asm;\nasm volatile (*handler)(void);" + rest,
        ),
      ).toEqual([
        expect.objectContaining({ names: ["asm"] }),
        expect.objectContaining({ names: ["handler"] }),
        expect.objectContaining({ fields: [["value", "int"]] }),
        expect.objectContaining({ names: ["next"] }),
      ]);
    });

    it("a member whose name starts with asm is a field", () => {
      expect(
        struct("struct Line { int asmLine; int after; };" + rest).fields.map(
          (field) => field.declarator.name,
        ),
      ).toEqual(["asmLine", "after"]);
    });

    it.each([
      ["on one line", "asm { nop; }"],
      ["over lines", "asm\n    {\n        nop;\n    }"],
      ["behind a comment", "asm /* data */ { table: .long 0 }"],
    ])("a block of assembly %s is skipped", (_where, block) => {
      const header = `static inline void pause(void) { ${block} }`;

      expect(declared(header + rest)).toEqual(
        declared("static inline void pause(void) { }" + rest),
      );
    });
  });

  it("gives each enum member its own span", () => {
    const decl = declarations(`enum Color {\n  RED,\n  GREEN\n};`)[0];
    if (decl.kind !== "declaration" || !decl.enum) throw new Error("no enum");
    expect(decl.enum.members.map((m) => [m.name, m.span.line])).toEqual([
      ["RED", 2],
      ["GREEN", 3],
    ]);
  });
});
