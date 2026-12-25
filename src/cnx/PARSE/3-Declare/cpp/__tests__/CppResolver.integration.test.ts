/**
 * Integration tests for CppResolver.
 * Verifies that the resolver correctly extracts symbols from 1.2's lowered C++ headers (#1991).
 */

import { describe, it, expect, beforeEach } from "vitest";
import CppResolver from "../index";
import SymbolTable from "../../SymbolTable";
import TestHelpers from "./testHelpers";
import CResolver from "../../c/index";
import CTestHelpers from "../../c/__tests__/testHelpers";
import type TCSymbol from "../../../../types/symbols/c/TCSymbol";
import type TCppSymbol from "../../../../types/symbols/cpp/TCppSymbol";

describe("CppResolver", () => {
  let symbolTable: SymbolTable;

  beforeEach(() => {
    symbolTable = new SymbolTable();
  });

  describe("pointer typedefs (#1164)", () => {
    it("records a typedef of a pointer to a struct rather than collecting a variable", () => {
      const source = `struct opaque_t { int value; };
typedef struct opaque_t* handle_t;`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "handles.hpp", symbolTable);

      // A pointer typedef is a type. Collected as a variable it became
      // "handle_t of type int", and the generated header then forward-declared
      // `typedef struct handle_t handle_t;` -- a different type entirely.
      expect(symbolTable.isPointerTypedef("handle_t")).toBe(true);
      expect(
        result.symbols.filter(
          (symbol) => symbol.name === "handle_t" && symbol.kind === "variable",
        ),
      ).toHaveLength(0);
    });

    it("leaves an ordinary variable declaration alone", () => {
      const source = `int counter;`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "vars.hpp", symbolTable);

      expect(symbolTable.isPointerTypedef("counter")).toBe(false);
      expect(
        result.symbols.some(
          (symbol) => symbol.name === "counter" && symbol.kind === "variable",
        ),
      ).toBe(true);
    });
  });

  describe("namespace collection", () => {
    it("collects a simple namespace", () => {
      const source = `namespace MyNamespace { }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(1);
      expect(result.symbols[0]).toMatchObject({
        kind: "namespace",
        name: "MyNamespace",
        sourceFile: "test.hpp",
      });
    });

    it("collects nested namespaces", () => {
      const source = `namespace Outer { namespace Inner { } }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(2);
      expect(result.symbols[0].name).toBe("Outer");
      expect(result.symbols[1].name).toBe("Outer::Inner");
    });
  });

  describe("linkage specifications (#2064)", () => {
    it("collects the declarations of an extern block and a single extern declaration", () => {
      const source = `extern "C" { void start(void); enum { N = 3 }; }
extern "C++" int stop();
namespace io { extern "C" { int poll(void); } }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols.map((symbol) => symbol.name)).toEqual(
        expect.arrayContaining(["start", "N", "stop", "io", "io::poll"]),
      );
    });
  });

  describe("class bases (#2510 review)", () => {
    it("records each base as written", () => {
      const source = `struct A {}; struct B {};
struct D : public A, protected ::B, TLimits<3> {};`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const derived = result.symbols.find((symbol) => symbol.name === "D");
      expect(derived?.kind === "class" && derived.bases).toEqual([
        "A",
        "::B",
        "TLimits<3>",
      ]);
      const base = result.symbols.find((symbol) => symbol.name === "A");
      expect(base?.kind === "class" && base.bases).toBeUndefined();
    });
  });

  describe("class collection", () => {
    it("collects a simple class", () => {
      const source = `class MyClass { };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(1);
      expect(result.symbols[0]).toMatchObject({
        kind: "class",
        name: "MyClass",
        sourceFile: "test.hpp",
      });
    });

    it("collects a class with fields", () => {
      const source = `class Point { int x; int y; };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(1);
      const classSymbol = result.symbols[0];
      expect(classSymbol.kind).toBe("class");

      // Verify fields are stored in symbol table
      const xType = symbolTable.getStructFields("Point")?.get("x")?.type;
      expect(xType).toBe("int");

      const yType = symbolTable.getStructFields("Point")?.get("y")?.type;
      expect(yType).toBe("int");
    });

    it("collects class in namespace", () => {
      const source = `namespace NS { class MyClass { }; }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const classSymbol = result.symbols.find((s) => s.kind === "class");
      expect(classSymbol).toBeDefined();
      expect(classSymbol!.name).toBe("NS::MyClass");
      expect(classSymbol!.parent).toBe("NS");
    });

    it("collects member functions", () => {
      const source = `class MyClass { void doSomething(); int getValue(); };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const funcSymbols = result.symbols.filter((s) => s.kind === "function");
      expect(funcSymbols).toHaveLength(2);
      expect(funcSymbols[0].name).toBe("MyClass::doSomething");
      expect(funcSymbols[1].name).toBe("MyClass::getValue");
    });

    it("collects inline member function definitions", () => {
      const source = `class MyClass { void inline_func() { } };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const funcSymbol = result.symbols.find((s) => s.kind === "function");
      expect(funcSymbol).toBeDefined();
      expect(funcSymbol!.name).toBe("MyClass::inline_func");
    });

    it("records which member functions are declared `const` (ADR-071)", () => {
      const source = `class C { int get() const; void set(int v); int peek() const { return 0; } };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const constness = result.symbols
        .filter((s) => s.kind === "function")
        .map((s) => [
          s.name,
          s.kind === "function" && s.isConstMember === true,
        ]);
      expect(constness).toEqual([
        ["C::get", true],
        ["C::set", false],
        ["C::peek", true],
      ]);
    });
  });

  describe("enum collection", () => {
    it("collects a simple enum", () => {
      const source = `enum Color { RED, GREEN, BLUE };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(4);
      expect(result.symbols[0]).toMatchObject({
        kind: "enum",
        name: "Color",
        sourceFile: "test.hpp",
      });
      // #2510 review: an unscoped enum's constants are file-scope names
      expect(result.symbols.slice(1).map((s) => [s.kind, s.name])).toEqual([
        ["enum_member", "RED"],
        ["enum_member", "GREEN"],
        ["enum_member", "BLUE"],
      ]);
    });

    it("scopes a class enum's constants to the class, and records none for an enum class (#2510 review)", () => {
      const source = `namespace ns { struct P { enum { N = 3 } kind; enum class K { A }; }; enum { TOP }; }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);
      const members = result.symbols.filter((s) => s.kind === "enum_member");
      expect(members).toEqual([
        expect.objectContaining({
          name: "ns::P::N",
          unqualifiedName: "N",
          parent: "ns",
          inStruct: "ns::P",
        }),
        expect.objectContaining({ name: "ns::TOP", unqualifiedName: "TOP" }),
      ]);
      expect(members[1]).not.toHaveProperty("inStruct");
    });

    it("collects typed enum with bit width", () => {
      const source = `enum class EPressureType : uint8_t { PSIA, PSIG };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const enumSymbol = result.symbols.find((s) => s.kind === "enum");
      expect(enumSymbol).toBeDefined();
      expect(enumSymbol!.name).toBe("EPressureType");

      // Check that bit width was stored in symbol table
      const bitWidth = symbolTable.getEnumBitWidth("EPressureType");
      expect(bitWidth).toBe(8);
    });
  });

  describe("function collection", () => {
    it("collects a free function definition", () => {
      const source = `void myFunction() { }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(1);
      expect(result.symbols[0]).toMatchObject({
        kind: "function",
        name: "myFunction",
        type: "void",
      });
    });

    it("collects function with parameters", () => {
      const source = `int add(int a, int b) { return a + b; }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const funcSymbol = result.symbols[0];
      expect(funcSymbol.kind).toBe("function");
      if (funcSymbol.kind === "function") {
        expect(funcSymbol.parameters).toHaveLength(2);
        expect(funcSymbol.parameters![0].name).toBe("a");
        expect(funcSymbol.parameters![0].type).toBe("int");
      }
    });

    it("collects function declaration (prototype)", () => {
      const source = `int myFunc(int x);`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const funcSymbol = result.symbols[0];
      expect(funcSymbol.kind).toBe("function");
      if (funcSymbol.kind === "function") {
        expect(funcSymbol.isDeclaration).toBe(true);
      }
    });

    it("collects function in namespace", () => {
      const source = `namespace NS { void foo() { } }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const funcSymbol = result.symbols.find((s) => s.kind === "function");
      expect(funcSymbol).toBeDefined();
      expect(funcSymbol!.name).toBe("NS::foo");
    });
  });

  // #1760 review: a data member records its declarator's indirection as the
  // C side does, and a function-pointer member is a data member -- it had no
  // name, so it was dropped
  describe("data member declarators", () => {
    it("records pointer and function-pointer members, a reference as its base", () => {
      const tree = TestHelpers.parseCpp(`struct Ops {
    float (*readLevel)();
    uint8_t *buf;
    int &r;
    uint8_t flags;
};`);
      expect(tree).not.toBeNull();
      CppResolver.resolve(tree!, "ops.hpp", symbolTable);
      const fields = symbolTable.getStructFields("Ops");
      expect(fields?.get("readLevel")?.type).toBe("float (*)()");
      expect(fields?.get("buf")?.type).toBe("uint8_t*");
      expect(fields?.get("r")?.type).toBe("int");
      // Control: a plain member is its type
      expect(fields?.get("flags")?.type).toBe("uint8_t");
    });
  });

  describe("variable collection", () => {
    it("collects a global variable", () => {
      const source = `int globalVar;`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(1);
      expect(result.symbols[0]).toMatchObject({
        kind: "variable",
        name: "globalVar",
        type: "int",
      });
    });

    // #1760 review: a C++ variable's spelling keeps `volatile` too
    it("keeps volatile in a variable's spelling", () => {
      const tree = TestHelpers.parseCpp(`extern volatile float cvf;`);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);
      expect(result.symbols[0]).toMatchObject({
        kind: "variable",
        name: "cvf",
        type: "volatile float",
      });
    });

    it("collects array variable", () => {
      const source = `int buffer[32];`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const varSymbol = result.symbols[0];
      expect(varSymbol.kind).toBe("variable");
      if (varSymbol.kind === "variable") {
        expect(varSymbol.isArray).toBe(true);
        expect(varSymbol.arrayDimensions).toEqual([32]);
      }
    });
  });

  describe("type alias collection", () => {
    it("collects a using alias", () => {
      const source = `using MyInt = int;`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols).toHaveLength(1);
      expect(result.symbols[0]).toMatchObject({
        kind: "type",
        name: "MyInt",
      });
    });

    it("collects a non-pointer typedef as the type it names, as a using alias (#1213)", () => {
      const source = `typedef unsigned char byte_t;
namespace Vendor { typedef unsigned short Word; }`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      // Collected as a variable, `byte_t b` declared no integer cnx could read
      expect(
        result.symbols.filter((symbol) => symbol.kind === "variable"),
      ).toHaveLength(0);
      expect(
        result.symbols.filter((symbol) => symbol.kind === "type"),
      ).toMatchObject([
        { name: "byte_t", type: "unsigned char" },
        {
          name: "Vendor::Word",
          unqualifiedName: "Word",
          type: "unsigned short",
        },
      ]);
    });

    it("records an array or function typedef as a C header's typedef does (#1213)", () => {
      const source = `typedef unsigned char buffer_t[4];
typedef const char *names_t[2];
typedef void handler_t(int);`;
      const cppTree = TestHelpers.parseCpp(source);
      const cTree = CTestHelpers.parseC(source);
      expect(cppTree).not.toBeNull();
      expect(cTree).not.toBeNull();
      const typesOf = (symbols: ReadonlyArray<TCSymbol | TCppSymbol>) =>
        symbols.flatMap((symbol) =>
          symbol.kind === "type"
            ? [[symbol.name, symbol.type, symbol.arrayDimensions ?? []]]
            : [],
        );

      const cpp = typesOf(
        CppResolver.resolve(cppTree!, "test.hpp", symbolTable).symbols,
      );
      // One rule for both headers: `buffer_t b` is four bytes from either
      expect(cpp).toEqual([
        ["buffer_t", "unsigned char", [4]],
        ["names_t", "char*", [2]],
        ["handler_t", "void (int)", []],
      ]);
      expect(typesOf(CResolver.resolve(cTree!, "test.h").symbols)).toEqual(cpp);
    });
  });

  describe("anonymous struct typedef", () => {
    it("collects anonymous struct with typedef name", () => {
      const source = `typedef struct { int x; int y; } Point;`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      const classSymbol = result.symbols.find((s) => s.kind === "class");
      expect(classSymbol).toBeDefined();
      expect(classSymbol!.name).toBe("Point");
    });

    // #2602: with no typedef, the name is a variable's, of a struct type
    // that has none, and its members are recorded under the type's text
    it("collects a variable of a struct with no name, not a class", () => {
      const source = `struct { int x; int y; } point;`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      expect(result.symbols.filter((s) => s.kind === "class")).toEqual([]);
      const variable = result.symbols.find((s) => s.kind === "variable");
      expect(variable).toMatchObject({
        name: "point",
        type: "struct { int x; int y; }",
      });
      expect([
        ...(symbolTable.getStructFields("struct { int x; int y; }")?.keys() ??
          []),
      ]).toEqual(["x", "y"]);
    });

    // #1609: only a typedef of the struct itself names it. A pointer's, an
    // array's or a function's was read as the struct, its element count lost.
    it.each([
      ["a pointer", "*Registers", ["Registers = struct { int x; }*"]],
      ["an array", "Tri[3]", ["Tri = struct { int x; }[3]"]],
      ["a function", "Make(void)", ["Make = struct { int x; } (void)"]],
      ["itself", "Dev", ["class:Dev"]],
      [
        "itself, then a pointer to it",
        "Dev, *DevPtr",
        ["class:Dev", "DevPtr = Dev*"],
      ],
      [
        "each of these, spelled by the one that names it",
        "*DevPtr, Dev, Devs[2], Again",
        ["DevPtr = Dev*", "class:Dev", "Devs = Dev[2]", "Again = Dev"],
      ],
    ])("declares %s", (_what, declarators, expected) => {
      const tree = TestHelpers.parseCpp(
        `typedef struct { int x; } ${declarators};`,
      );
      expect(
        CppResolver.resolve(tree!, "test.hpp", symbolTable).symbols.map((s) =>
          s.kind === "type"
            ? `${s.name} = ${s.type}${(s.arrayDimensions ?? []).map((n) => `[${n}]`).join("")}`
            : `${s.kind}:${s.name}`,
        ),
      ).toEqual(expected);
    });

    it("keeps the members of a struct nothing names under the text that spells it", () => {
      const tree = TestHelpers.parseCpp(
        `typedef struct { int x; } *Registers;`,
      );
      CppResolver.resolve(tree!, "test.hpp", symbolTable);
      expect(symbolTable.getStructFields("Registers")).toBeUndefined();
      expect([
        ...(symbolTable.getStructFields("struct { int x; }")?.keys() ?? []),
      ]).toEqual(["x"]);
    });

    // #1609: its bounds read them (#2510), as a named class's do. The C++
    // reader dropped them, so a later macro of the name was the bound.
    it.each([
      ["a typedef's pointer", "typedef ", " *Registers"],
      ["a typedef's array", "typedef ", " Pair[2]"],
      ["a variable", "extern ", " loose"],
    ])(
      "keeps the enum constants of a struct behind %s",
      (_what, start, end) => {
        const tree = TestHelpers.parseCpp(
          `${start}struct { enum { DEPTH = 2 } kind; }${end};`,
        );
        expect(
          CppResolver.resolve(tree!, "test.hpp", symbolTable).symbols.find(
            (symbol) => symbol.kind === "enum_member",
          ),
        ).toMatchObject({
          unqualifiedName: "DEPTH",
          inStruct: "struct { enum {DEPTH=2} kind; }",
        });
      },
    );
  });

  // ADR-058: "length" is no longer reserved since .length was deprecated
  describe("warnings", () => {
    it("does not warn about 'length' field names after ADR-058", () => {
      const source = `class MyStruct { int length; };`;
      const tree = TestHelpers.parseCpp(source);
      expect(tree).not.toBeNull();
      const result = CppResolver.resolve(tree!, "test.hpp", symbolTable);

      // No warnings since "length" is no longer reserved
      expect(result.warnings).toHaveLength(0);
    });
  });
});
