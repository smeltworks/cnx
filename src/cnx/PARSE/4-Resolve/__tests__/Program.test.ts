import ProgramLowering from "../../2-Parse/ProgramLowering";
import noForeign from "./noForeignSymbols";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ConstantFold from "../../../utils/ConstantFold";
import parse from "../../3-Declare/cnx/__tests__/testHelpers";
import CnxResolver from "../../3-Declare/cnx/index";
import BindingSite from "../../../utils/BindingSite";
import Program from "../Program";
import SymbolGuards from "../../../types/symbols/SymbolGuards";
import type IVariableSymbol from "../../../types/symbols/IVariableSymbol";
import type IStructSymbol from "../../../types/symbols/IStructSymbol";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import SymbolRegistry from "../../3-Declare/SymbolRegistry";
import TypeResolver from "../../../utils/TypeResolver";
import type IFileSymbols from "../../../types/IFileSymbols";
import type TSymbol from "../../../types/symbols/TSymbol";
import type TCSymbol from "../../../types/symbols/c/TCSymbol";
import type IProgram from "../../../types/IProgram";
import type IFoldedConstant from "../../../types/IFoldedConstant";
import UNRESOLVED_DIMENSION from "../../../types/UNRESOLVED_DIMENSION";
import SymbolTable from "../../3-Declare/SymbolTable";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import type ILexicalFrame from "../../../types/ILexicalFrame";
import type ILocalDeclaration from "../../../types/ILocalDeclaration";
import type IOverflowBounds from "../../../types/IOverflowBounds";
import type TSettledBound from "../../../types/TSettledBound";

/**
 * #1175: a bare name's compile-time value where it is used -- what
 * `constantAt` answered, asked of `constantValueOf` with the name written there
 */
function constantAt(
  program: IProgram,
  sourceFile: string,
  name: string,
  at: { line: number; column: number },
): IFoldedConstant | null {
  const result = program.constantValueOf(sourceFile, {
    kind: "name",
    root: null,
    path: [name],
    at: { ...at, endLine: at.line, endColumn: at.column },
  });
  return result.kind === "value"
    ? { value: Number(result.value), typeName: result.typeName }
    : null;
}

/**
 * 1.4 Resolve's artifact, built from real Declare output rather than hand-made
 * symbols: the questions here are about what happens when files are COMBINED,
 * and a hand-written `IFileSymbols` would let the test agree with itself about
 * a shape Declare never emits.
 */
let registry = new SymbolRegistry();

beforeEach(() => {
  registry = new SymbolRegistry();
});

describe("Program", () => {
  // CLAUDE.md, "Test isolation": CnxResolver writes to the SymbolRegistry.

  const declare = (code: string, sourceFile: string): IFileSymbols =>
    CnxResolver.resolve(
      ProgramLowering.program(parse(code), null),
      sourceFile,
      registry,
    );

  const find = (symbols: ReadonlyArray<TSymbol>, name: string): TSymbol => {
    const found = symbols.find((symbol) => symbol.name === name);
    expect(found).toBeDefined();
    return found!;
  };

  /**
   * #1724: a program whose files include each other as `graph` says -- each
   * file to its DIRECT includes. A scope type is visible only through this
   * graph, so a test about one file reading another's must say that it
   * includes it, as the program it models would.
   */
  const including = (
    graph: Record<string, string[]>,
    reachOrder: readonly string[] = [],
  ) => ({
    cppMode: false,
    visibility: {
      reachOrder,
      cnxIncludesByFile: new Map(
        Object.entries(graph).map(([file, includes]) => [
          file,
          includes.map((path) => ({ path })),
        ]),
      ),
    },
  });

  // #1991: a pass after 1.4 reads the run's symbol table only off Program, so
  // 1.4 is what completes it -- 1.3's header symbols, plus the cnx ones it
  // resolved -- and hands that one table on.
  describe("symbolTable()", () => {
    it("is the table 1.3 declared into, completed with what 1.4 resolved", () => {
      const declared = new SymbolTable();
      declared.markOpaqueType("Handle");
      const program = Program.build([declare("u32 x <- 1;", "a.cnx")], {
        cppMode: false,
        symbolTable: declared,
      });

      expect(program.symbolTable()).toBe(declared);
      expect(program.symbolTable().isOpaqueType("Handle")).toBe(true);
      expect(
        program
          .symbolTable()
          .getTSymbolsByFile("a.cnx")
          .map((symbol) => symbol.name),
      ).toEqual(["x"]);
    });
  });

  // #2531: a header's type is read once per file, so every declaration in
  // the file that names it, at file scope or in a frame, holds one reading
  describe("a header type's reading (#2531)", () => {
    it("is one object for a global and a local naming the same header type", () => {
      const headers = new SymbolTable();
      headers.addCSymbol({
        sourceFile: "levels.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        kind: "type",
        name: "Level",
        type: "uint32_t",
      });
      const program = Program.build(
        [
          declare(
            "Level g;\nvoid f() {\n    Level l;\n    u32 x <- 0;\n}\n",
            "a.cnx",
          ),
        ],
        {
          cppMode: false,
          symbolTable: headers,
          headerPathsByFile: new Map([["a.cnx", new Set(["levels.h"])]]),
        },
      );
      const inBody = { line: 4, column: 4 };

      const global = program.bindValue("a.cnx", null, "g", inBody);
      const local = program.lexicalDeclarationAt("a.cnx", "l", inBody);

      expect(global?.kind).toBe("variable");
      const globalType = (global as { symbol: IVariableSymbol }).symbol.type;
      const localType = local?.type;
      const globalReading =
        "header" in globalType ? globalType.header : undefined;
      const localReading =
        localType !== undefined && "header" in localType
          ? localType.header
          : undefined;
      // Both are read, so neither side of the comparison below is missing
      expect(globalReading?.bits).toBe(32);
      expect(localReading?.bits).toBe(32);
      expect(localReading).toBe(globalReading);
    });

    it("is read in one view of the headers per file, the program's own", () => {
      const headers = new SymbolTable();
      headers.addCSymbol({
        sourceFile: "levels.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        kind: "type",
        name: "Level",
        type: "uint32_t",
      });
      const views = vi.spyOn(headers, "seenFrom");
      const program = Program.build([declare("Level g;\n", "a.cnx")], {
        cppMode: false,
        symbolTable: headers,
        headerPathsByFile: new Map([["a.cnx", new Set(["levels.h"])]]),
      });

      // The settle read `Level` in a view; the program's is that view
      expect(views).toHaveBeenCalledTimes(1);
      expect(program.symbolTableFor("a.cnx")).toBe(views.mock.results[0].value);
      expect(views).toHaveBeenCalledTimes(1);
    });
  });

  describe("memberOf() (#2116)", () => {
    it("finds a symbol by its scope path and name, not by an encoded C name", () => {
      const program = Program.build(
        [
          declare(
            "u32 x <- 1;\nscope Motor { public u32 speed <- 2; }",
            "a.cnx",
          ),
        ],
        { cppMode: false, symbolTable: new SymbolTable() },
      );

      expect(program.memberOf("a.cnx", "", "x")).toBe(
        program.symbolByCName("x"),
      );
      expect(
        program.memberOf("a.cnx", "Motor", "speed")?.fullyQualifiedCName,
      ).toBe("Motor__speed");
      // Negative control: a name declared elsewhere is not a member here.
      expect(program.memberOf("a.cnx", "", "speed")).toBeUndefined();
    });

    // #2275, ADR-030: a scope reopened in several files has the members of
    // those the asking file includes, whichever file the run declares first
    describe("for a scope two files reopen", () => {
      const sources: Record<string, string> = {
        "first.cnx": "scope Motor { public void first() { } }",
        "later.cnx": "scope Motor { public void later() { } }",
        "user.cnx": "u32 x <- 1;",
        "stranger.cnx": "u32 y <- 1;",
      };
      const at = { line: 1, column: 11 };
      const programOf = (files: readonly string[]) =>
        Program.build(
          files.map((file) => declare(sources[file], file)),
          {
            ...including({ "user.cnx": ["later.cnx"] }),
            symbolTable: new SymbolTable(),
            registry,
          },
        );

      it.each([
        ["first.cnx, later.cnx", ["first.cnx", "later.cnx"]],
        ["later.cnx, first.cnx", ["later.cnx", "first.cnx"]],
      ])("in the order %s", (_order, parts) => {
        const program = programOf([...parts, "user.cnx", "stranger.cnx"]);

        expect(program.memberOf("user.cnx", "Motor", "later")).toBeDefined();
        expect(program.memberOf("user.cnx", "Motor", "first")).toBeUndefined();
        expect(program.memberOf("stranger.cnx", "Motor", "later")).toBe(
          undefined,
        );
        // The scope itself is visible through any one of its parts
        expect(program.bindValue("user.cnx", null, "Motor", at)).toEqual({
          kind: "scope",
          scopePath: "Motor",
        });
        expect(program.bindValue("stranger.cnx", null, "Motor", at)).toBeNull();
      });

      it("sees a cnx symbol only through the include closure", () => {
        const program = programOf(["first.cnx", "later.cnx", "user.cnx"]);
        const later = program.symbolByCName("Motor__later")!;
        const first = program.symbolByCName("Motor__first")!;

        expect(program.seesSymbol("user.cnx", later)).toBe(true);
        expect(program.seesSymbol("user.cnx", first)).toBe(false);
        // A file sees what it declares itself
        expect(program.seesSymbol("first.cnx", first)).toBe(true);
      });

      // One symbol stands for every block, so where it is declared depends on
      // the asking file: its own block, else one it includes, else nowhere
      it.each([
        ["first.cnx", "first.cnx"],
        ["later.cnx", "later.cnx"],
        ["user.cnx", "later.cnx"],
        ["both.cnx", "both.cnx"],
        ["stranger.cnx", undefined],
      ])("places the scope for %s in %s", (asking, expected) => {
        const program = Program.build(
          [
            ...["first.cnx", "later.cnx", "user.cnx", "stranger.cnx"].map(
              (file) => declare(sources[file], file),
            ),
            declare("scope Motor { public void both() { } }", "both.cnx"),
          ],
          {
            ...including({
              "user.cnx": ["later.cnx"],
              "both.cnx": ["first.cnx"],
            }),
            symbolTable: new SymbolTable(),
            registry,
          },
        );
        const motor = program.symbolByCName("Motor")!;

        expect(program.visibleSiteOf(asking, motor)?.sourcePath).toBe(expected);
        expect(program.seesSymbol(asking, motor)).toBe(expected !== undefined);
        expect(
          BindingSite.ofCName("Motor", { program, sourceFile: asking })
            ?.sourcePath,
        ).toBe(expected);
      });

      it.each([
        ["first.cnx", ["first.cnx", "later.cnx"]],
        ["later.cnx", ["later.cnx", "first.cnx"]],
      ])(
        "places the scope at %s, the first its reader includes, in any run order",
        (expected, included) => {
          for (const parts of [
            ["first.cnx", "later.cnx"],
            ["later.cnx", "first.cnx"],
          ]) {
            registry = new SymbolRegistry();
            const program = Program.build(
              [...parts, "user.cnx"].map((file) =>
                declare(sources[file], file),
              ),
              {
                ...including({ "user.cnx": included }),
                symbolTable: new SymbolTable(),
                registry,
              },
            );
            const motor = program.symbolByCName("Motor")!;
            expect(program.visibleSiteOf("user.cnx", motor)?.sourcePath).toBe(
              expected,
            );
          }
        },
      );
    });
  });

  // #1760 review: a file the program does not hold is a caller's bug. The
  // binding accessors used to fall back to "no locals" for one, which loses
  // every shadowing decision with no error, while lexicalFrameAt asserted.
  describe("a file the program does not hold", () => {
    // After the one declaration, which a use inside it would not see (#1643)
    const at = { line: 2, column: 0, endLine: 2, endColumn: 0 };

    it("is an internal error for every lexical accessor", () => {
      const program = Program.build([declare("u32 x <- 1;", "a.cnx")], {
        cppMode: false,
      });
      expect(() => program.bindValue("nope.cnx", null, "x", at)).toThrow(
        "nope.cnx is a file of this program",
      );
      expect(() => program.lexicalDeclarationAt("nope.cnx", "x", at)).toThrow(
        "nope.cnx is a file of this program",
      );
      expect(() => program.lexicalFrameAt("nope.cnx", at)).toThrow(
        "nope.cnx is a file of this program",
      );
    });

    it("is an internal error for a question about what it sees", () => {
      const program = Program.build([declare("u32 x <- 1;", "a.cnx")], {
        cppMode: false,
      });
      const x = program.symbolByCName("x")!;
      expect(() => program.seesSymbol("nope.cnx", x)).toThrow(
        "nope.cnx is a file of this program",
      );
      expect(() => program.memberOf("nope.cnx", "", "x")).toThrow(
        "nope.cnx is a file of this program",
      );
      // negative control: the file it holds sees its own
      expect(program.seesSymbol("a.cnx", x)).toBe(true);
    });

    it("still answers for a file it holds", () => {
      const program = Program.build([declare("u32 x <- 1;", "a.cnx")], {
        cppMode: false,
      });
      expect(program.bindValue("a.cnx", null, "x", at)).toMatchObject({
        kind: "variable",
      });
      expect(program.lexicalDeclarationAt("a.cnx", "x", at)).toBeNull();
    });
  });

  // #1643 review: codegen reads a declaration's own facts by its identity,
  // never by binding a position rebuilt from its syntax.
  describe("the declaration a declarator names", () => {
    const build = (source: string) =>
      Program.build([declare(source, "a.cnx")], { cppMode: false });

    it("is the shadowing local itself, not the one its initializer reads", () => {
      const program = build("void f() { u32 n <- 1; { u32 n <- n; } }");
      expect(
        program.declarationOf("a.cnx", "n", { line: 1, column: 29 }),
      ).toMatchObject({ kind: "local", declaration: { span: { column: 29 } } });
      // negative control: the outer declarator names the outer local
      expect(
        program.declarationOf("a.cnx", "n", { line: 1, column: 15 }),
      ).toMatchObject({ kind: "local", declaration: { span: { column: 15 } } });
    });

    it("is a global's own variable, and nothing for a name it does not declare", () => {
      const program = build("u32 g <- 1;");
      const declarator = { line: 1, column: 4 };
      expect(program.declarationOf("a.cnx", "g", declarator)).toMatchObject({
        kind: "variable",
        symbol: { name: "g" },
      });
      expect(program.declarationOf("a.cnx", "zz", declarator)).toBeNull();
    });
  });

  // #2019: the names a header-reaching file may not leave to the header --
  // those a declaration of its own would bind, were it closed (ADR-030).
  describe("a name that may be a header's", () => {
    const build = (source: string, reachesHeader = true) =>
      Program.build([declare(source, "a.cnx")], {
        cppMode: false,
        filesIncludingForeignHeaders: new Set(reachesHeader ? ["a.cnx"] : []),
      });

    it("is not a global above its declaration, bare or through `global.`", () => {
      const program = build("u32 a <- b + 1;\nu32 b <- 1;\nu32 c <- b;");
      const above = { line: 1, column: 9 };
      expect(program.mayBeHeaderName("a.cnx", null, "b", above)).toBe(false);
      expect(program.mayBeHeaderName("a.cnx", "global", "b", above)).toBe(
        false,
      );
      // negative control: a name nothing declares
      expect(program.mayBeHeaderName("a.cnx", null, "zz", above)).toBe(true);
    });

    it("is not a local in its own initializer", () => {
      const program = build("void f() { u32 n <- n + 1; u32 m <- n; }");
      const own = { line: 1, column: 20 };
      expect(program.mayBeHeaderName("a.cnx", null, "n", own)).toBe(false);
    });

    it("is no name through `this.`: no header declares a member of a scope", () => {
      const program = build(
        "scope S {\n  public void f() { this.x <- 1; this.y <- 1; }\n  u32 x;\n}\n",
      );
      const use = { line: 2, column: 20 };
      // `x` is declared below the use, `y` nowhere
      expect(program.mayBeHeaderName("a.cnx", "this", "x", use)).toBe(false);
      expect(program.mayBeHeaderName("a.cnx", "this", "y", use)).toBe(false);
      // negative control: the same name without `this.`
      expect(program.mayBeHeaderName("a.cnx", null, "y", use)).toBe(true);
      expect(program.mayBeHeaderName("a.cnx", "global", "y", use)).toBe(true);
    });

    it("is a name declared only where it cannot bind: another function's local, a scope's member", () => {
      const program = build(
        "scope S { u32 m; }\nvoid f() { u32 n <- 1; }\nvoid g() { u32 k <- n + m; }",
      );
      const use = { line: 3, column: 20 };
      expect(program.mayBeHeaderName("a.cnx", null, "n", use)).toBe(true);
      expect(program.mayBeHeaderName("a.cnx", null, "m", use)).toBe(true);
    });

    it("is nothing in a file that reaches no header", () => {
      const program = build("u32 a <- 1;", false);
      expect(
        program.mayBeHeaderName("a.cnx", null, "LED_PIN", {
          line: 1,
          column: 0,
        }),
      ).toBe(false);
    });
  });

  describe("the copy a scope holds", () => {
    it("settles a scope member's parameter type, not just the file's own list", () => {
      // `IScopeSymbol.functions` is type-bearing, and it was excluded from the
      // settle on the stated grounds that "scope carries no TType". It does:
      // each entry is an `IFunctionSymbol` with a return type and parameter
      // types. 37 corpus fixtures carried an unsettled type here.
      const lib = declare(
        `scope Chip { public struct Point { u32 x; } }`,
        "lib.cnx",
      );
      const use = declare(
        `scope Chip { public u32 area(Point p) { return p.x; } }`,
        "use.cnx",
      );

      Program.build([lib, use], including({ "use.cnx": ["lib.cnx"] }));

      const scope = registry.getScope("Chip");
      expect(scope).toBeDefined();
      const area = scope!.functions.find((f) => f.name === "area");
      expect(area).toBeDefined();
      expect(TypeResolver.getTypeName(area!.parameters[0].type)).toBe(
        "Chip__Point",
      );
    });

    it("is the SAME object the file's symbol list holds, not an equal copy", () => {
      // The property a corpus fixture cannot assert. Settling the registry's
      // copy separately would make both readers correct and still leave two
      // objects, so the next writer to either one reintroduces the divergence
      // silently. One original settles to one object.
      const lib = declare(
        `scope Chip { public struct Point { u32 x; } }`,
        "lib.cnx",
      );
      const use = declare(
        `scope Chip { public u32 area(Point p) { return p.x; } }`,
        "use.cnx",
      );

      const program = Program.build(
        [lib, use],
        including({ "use.cnx": ["lib.cnx"] }),
      );

      const fromProgram = find(program.symbolsInFile("use.cnx"), "area");
      const fromRegistry = registry
        .getScope("Chip")!
        .functions.find((f) => f.name === "area");

      expect(fromRegistry).toBe(fromProgram);
    });

    it("leaves a sibling file's scope member for that file's own settle", () => {
      // A scope spanned across files (#1333) is ONE object holding every
      // contributing file's functions. Settling all of them while processing
      // the first would overwrite what the second file settles, so the settle
      // consults its memo of what THIS file declared. Both end up settled;
      // neither clobbers the other.
      const lib = declare(
        `scope Chip { public struct Point { u32 x; } }`,
        "lib.cnx",
      );
      const a = declare(
        `scope Chip { public u32 areaA(Point p) { return p.x; } }`,
        "a.cnx",
      );
      const b = declare(
        `scope Chip { public u32 areaB(Point p) { return p.x; } }`,
        "b.cnx",
      );

      Program.build(
        [lib, a, b],
        including({ "a.cnx": ["lib.cnx"], "b.cnx": ["lib.cnx"] }),
      );

      const functions = registry.getScope("Chip")!.functions;
      for (const name of ["areaA", "areaB"]) {
        const fn = functions.find((f) => f.name === name);
        expect(fn, name).toBeDefined();
        expect(TypeResolver.getTypeName(fn!.parameters[0].type), name).toBe(
          "Chip__Point",
        );
      }
    });
  });

  describe("the scope types a file can see", () => {
    it("settles a bare name to a scope type an INCLUDED file declares", () => {
      // The whole point of the pass. `lib.cnx` declares `Lib.Point`; `use.cnx`
      // includes it, reopens the scope and names `Point` bare. Declare cannot
      // settle that -- it sees one file -- so it defers, and only 1.4, which
      // holds every file and the include graph, answers.
      const lib = declare(
        `scope Lib { public struct Point { u32 x; u32 y; } }`,
        "lib.cnx",
      );
      const use = declare(
        `scope Lib { public Point origin() { return this.stored; } }`,
        "use.cnx",
      );

      const program = Program.build(
        [lib, use],
        including({ "use.cnx": ["lib.cnx"] }),
      );

      expect(program.isScopeTypeVisibleFrom("use.cnx", "Lib__Point")).toBe(
        true,
      );

      const origin = find(program.symbolsInFile("use.cnx"), "origin");
      expect(SymbolGuards.isFunction(origin)).toBe(true);
      if (SymbolGuards.isFunction(origin)) {
        expect(TypeResolver.getTypeName(origin.returnType)).toBe("Lib__Point");
      }
    });

    it("leaves a bare name alone when no file declares that scope type", () => {
      // The negative control for the test above. Same file, same bare `Point`,
      // and the ONLY difference is that nothing declares `Lib.Point` -- so it
      // must stay `Point` and bind the global type. Without this, a settlement
      // that qualified unconditionally would pass the positive case.
      const use = declare(
        `scope Lib { public Point origin() { return this.stored; } }`,
        "use.cnx",
      );

      const program = Program.build([use], { cppMode: false });

      expect(program.isScopeTypeVisibleFrom("use.cnx", "Lib__Point")).toBe(
        false,
      );

      const origin = find(program.symbolsInFile("use.cnx"), "origin");
      expect(SymbolGuards.isFunction(origin)).toBe(true);
      if (SymbolGuards.isFunction(origin)) {
        expect(TypeResolver.getTypeName(origin.returnType)).toBe("Point");
      }
    });

    it("settles a bare name to a scope type a later part declares, which is not defined yet outside a function's body (#1724, #2275)", () => {
      // The same two files as the positive case, both in the program, with no
      // include between them, and `use.cnx` the first the run reaches: it is
      // the scope's home, and `lib.cnx`'s part is written below it. The parts
      // of a scope are one scope, so the bare `Point` binds `Lib.Point` and
      // shadows a global of that name (ADR-057). It is defined below every
      // declaration of `use.cnx`, and the body of a function of `Lib` names it
      // all the same: the scope's functions follow all its declarations.
      const lib = declare(
        `scope Lib { public struct Point { u32 x; u32 y; } }`,
        "lib.cnx",
      );
      const use = declare(
        `scope Lib {\n  public Point origin() {\n    Point made;\n    return made;\n  }\n}\nu32 outside() {\n  return 1;\n}`,
        "use.cnx",
      );

      const program = Program.build(
        [lib, use],
        including({}, ["use.cnx", "lib.cnx"]),
      );

      expect(program.isScopeTypeVisibleFrom("use.cnx", "Lib__Point")).toBe(
        true,
      );
      // #2116: the same answer found by identity, carrying the stored C name
      const point = program.scopeTypeOf("use.cnx", "Lib", "Point");
      expect(point?.fullyQualifiedCName).toBe("Lib__Point");
      expect(program.scopeTypeOf("lib.cnx", "", "Point")).toBeUndefined();
      if (point === undefined) return;

      // The return type, in the signature: a declaration of an earlier part
      expect(
        program.typeNotUsableAt("use.cnx", point, { line: 2, column: 9 }),
      ).toEqual({ kind: "definedBelow" });
      // The local's type, in the body
      expect(
        program.typeNotUsableAt("use.cnx", point, { line: 3, column: 4 }),
      ).toBeNull();
      // The body of a function that is not the scope's
      expect(
        program.typeNotUsableAt("use.cnx", point, { line: 8, column: 2 }),
      ).toEqual({ kind: "definedBelow" });
      // The later part itself, where the type is above every use below it
      expect(
        program.typeNotUsableAt("lib.cnx", point, { line: 2, column: 0 }),
      ).toBeNull();

      const origin = find(program.symbolsInFile("use.cnx"), "origin");
      expect(SymbolGuards.isFunction(origin)).toBe(true);
      if (SymbolGuards.isFunction(origin)) {
        expect(TypeResolver.getTypeName(origin.returnType)).toBe("Lib__Point");
      }
    });

    it("holds a type of the file to its definition, but for a declaration of its scope (ADR-030, #2275)", () => {
      const file = declare(
        [
          "scope Lib {", // 1
          "  public u32 early() {", // 2
          "    Point made;", // 3
          "    return 1;", // 4
          "  }", // 5
          "  public struct Point { u32 x; }", // 6
          "  public u32 late() {", // 7
          "    return 2;", // 8
          "  }", // 9
          "}", // 10
          "u32 outside() {", // 11
          "  return 3;", // 12
          "}", // 13
          "struct Global { u32 n; }", // 14
        ].join("\n"),
        "one.cnx",
      );

      const program = Program.build([file], { cppMode: false });
      const point = program.scopeTypeOf("one.cnx", "Lib", "Point");
      const global = program.memberOf("one.cnx", "", "Global");
      const early = program.memberOf("one.cnx", "Lib", "early");
      expect(point?.kind).toBe("struct");
      expect(global?.kind).toBe("struct");
      if (point === undefined || global === undefined || early === undefined) {
        return;
      }
      const notUsable = (symbol: typeof point, line: number, column: number) =>
        program.typeNotUsableAt("one.cnx", symbol, { line, column });
      const below = { kind: "definedBelow" };

      // In the body of a function of the type's scope, above the definition
      expect(notUsable(point, 3, 4)).toBeNull();
      // In that function's signature: a declaration of the scope
      expect(notUsable(point, 2, 9)).toBeNull();
      // Inside the definition itself: no order puts a struct above itself
      expect(notUsable(point, 6, 24)).toEqual({
        kind: "holdsItself",
        chain: ["Lib.Point", "Lib.Point"],
      });
      // Below the definition, in a signature
      expect(notUsable(point, 7, 9)).toBeNull();
      // Outside the scope, below the definition
      expect(notUsable(point, 12, 2)).toBeNull();
      // A type at file scope is named after its definition, in a scope too
      expect(notUsable(global, 3, 4)).toEqual(below);
      expect(notUsable(global, 2, 9)).toEqual(below);
      expect(notUsable(global, 12, 2)).toEqual(below);
      // A symbol that is no struct, enum or bitmap is not held to this rule
      expect(notUsable(early, 1, 0)).toBeNull();
    });

    it("lets a declaration of a scope name a type of it declared below, and finds the struct that holds itself (ADR-030, #2275)", () => {
      const file = declare(
        [
          "scope Rig {", // 1
          "  public struct Mast {", // 2
          "    Yard yard;", // 3
          "    Trim trim;", // 4
          "  }", // 5
          "  Yard spare;", // 6
          "  public struct Yard {", // 7
          "    Sail[2] sails;", // 8
          "  }", // 9
          "  public struct Sail {", // 10
          "    u32 area;", // 11
          "  }", // 12
          "  public struct Loop {", // 13
          "    Knot knot;", // 14
          "  }", // 15
          "  public struct Knot {", // 16
          "    Loop loop;", // 17
          "  }", // 18
          "  public struct Beside {", // 19
          "    Loop loop;", // 20
          "  }", // 21
          "}", // 22
          "scope Rig {", // 23
          "  public enum Trim { LOOSE, TAUT }", // 24
          "}", // 25
        ].join("\n"),
        "rig.cnx",
      );

      const program = Program.build([file], { cppMode: false });
      const typeOf = (name: string) => {
        const type = program.scopeTypeOf("rig.cnx", "Rig", name);
        if (type === undefined) throw new Error(`no type ${name}`);
        return type;
      };
      const notUsable = (name: string, line: number, column: number) =>
        program.typeNotUsableAt("rig.cnx", typeOf(name), { line, column });

      // A field names a struct below it, and an enum of a block below
      expect(notUsable("Yard", 3, 4)).toBeNull();
      expect(notUsable("Trim", 4, 4)).toBeNull();
      // A variable of the scope, and the element of an array field
      expect(notUsable("Yard", 6, 2)).toBeNull();
      expect(notUsable("Sail", 8, 4)).toBeNull();
      // Two structs that hold each other, each at the field on the way round
      expect(notUsable("Knot", 14, 4)).toEqual({
        kind: "holdsItself",
        chain: ["Rig.Loop", "Rig.Knot", "Rig.Loop"],
      });
      expect(notUsable("Loop", 17, 4)).toEqual({
        kind: "holdsItself",
        chain: ["Rig.Knot", "Rig.Loop", "Rig.Knot"],
      });
      // A struct that holds one of them, and that neither holds
      expect(notUsable("Loop", 20, 4)).toBeNull();

      // C is given each struct after every struct it holds
      const rank = (name: string) =>
        program.structRankOf(typeOf(name).fullyQualifiedCName) ?? -1;
      expect(rank("Sail")).toBeLessThan(rank("Yard"));
      expect(rank("Yard")).toBeLessThan(rank("Mast"));
      expect(program.structRankOf("Rig__Trim")).toBeUndefined();
    });

    it("settles a bare name to a scope type an earlier part declares, with no include (#2275)", () => {
      // The files of the test above, and the ONLY difference is the order the
      // run reaches them in: `lib.cnx`'s part is the home, so its types are
      // above `use.cnx`'s part in the one C file that holds the scope.
      const lib = declare(
        `scope Lib { public struct Point { u32 x; u32 y; } }`,
        "lib.cnx",
      );
      const use = declare(
        `scope Lib { public Point origin() { return this.stored; } }`,
        "use.cnx",
      );

      const program = Program.build(
        [lib, use],
        including({}, ["lib.cnx", "use.cnx"]),
      );

      expect(program.isScopeTypeVisibleFrom("use.cnx", "Lib__Point")).toBe(
        true,
      );
      expect(
        program.scopeTypeOf("use.cnx", "Lib", "Point")?.fullyQualifiedCName,
      ).toBe("Lib__Point");

      const origin = find(program.symbolsInFile("use.cnx"), "origin");
      expect(SymbolGuards.isFunction(origin)).toBe(true);
      if (SymbolGuards.isFunction(origin)) {
        expect(TypeResolver.getTypeName(origin.returnType)).toBe("Lib__Point");
      }
    });

    it("sees a scope type through the whole include closure, not only direct includes", () => {
      // `use.cnx` reaches `lib.cnx` through `mid.cnx`. A visibility that read
      // only a file's direct includes would pass both tests above and fail here.
      const lib = declare(
        `scope Lib { public struct Point { u32 x; u32 y; } }`,
        "lib.cnx",
      );
      const mid = declare(`u32 unrelated <- 1;`, "mid.cnx");
      const use = declare(
        `scope Lib { public Point origin() { return this.stored; } }`,
        "use.cnx",
      );

      const program = Program.build(
        [lib, mid, use],
        including({ "use.cnx": ["mid.cnx"], "mid.cnx": ["lib.cnx"] }),
      );

      expect(program.isScopeTypeVisibleFrom("use.cnx", "Lib__Point")).toBe(
        true,
      );
      const origin = find(program.symbolsInFile("use.cnx"), "origin");
      expect(SymbolGuards.isFunction(origin)).toBe(true);
      if (SymbolGuards.isFunction(origin)) {
        expect(TypeResolver.getTypeName(origin.returnType)).toBe("Lib__Point");
      }
    });
  });

  describe("constant values", () => {
    // #1268 review: a float const has a value, so it costs no second round
    it("settles a float const beside a const-sized dimension in one round", () => {
      const attempts = vi.spyOn(ConstantFold, "constValue");
      try {
        Program.build(
          [
            declare(
              "const u32 N <- 4;\nconst f32 F <- 1.5;\nu8[N] a;",
              "lib.cnx",
            ),
          ],
          { cppMode: false },
        );
        expect(attempts.mock.calls).toHaveLength(2);
      } finally {
        attempts.mockRestore();
      }
    });

    it("reads a const declared in another file", () => {
      // #1220: the case where a per-file answer was wrong. `SIZE` is declared
      // in one file and asked about from another.
      // #1760 second review: a file sees a const its include closure
      // declares, so the program states the include, as the one it models
      // would.
      const lib = declare(`const u32 SIZE <- 4;`, "lib.cnx");
      const use = declare(`u32 unrelated <- 1;`, "use.cnx");

      const program = Program.build(
        [lib, use],
        including({ "use.cnx": ["lib.cnx"] }),
      );

      expect(
        constantAt(program, "use.cnx", "SIZE", { line: 1, column: 0 }),
      ).toEqual({ value: 4, typeName: "u32" });
    });

    // #1760 second review: the fold repeated rounds over every pending
    // const, O(n^2) in reverse dependency order. The guard counts attempts.
    // #1643: in reverse order each const names one not yet defined, so C0
    // has no value -- the attempts must still be linear.
    it.each([
      [
        "dependency",
        (i: number, _n: number) => (i === 0 ? "1" : `C${i - 1} + 1`),
        true,
      ],
      [
        "reverse dependency",
        (i: number, n: number) => (i === n - 1 ? "1" : `C${i + 1} + 1`),
        false,
      ],
    ])(
      "folds a chain of consts in %s order with a linear number of attempts",
      (_order, initializer, folds) => {
        const n = 200;
        const source = Array.from(
          { length: n },
          (_, i) => `const u32 C${i} <- ${initializer(i, n)};`,
        ).join("\n");
        const attempts = vi.spyOn(ConstantFold, "constValue");
        try {
          const program = Program.build([declare(source, "lib.cnx")], {
            cppMode: false,
          });
          const c0 = constantAt(program, "lib.cnx", "C0", {
            line: n + 1,
            column: 0,
          });
          if (folds) {
            expect(c0?.value).toBeGreaterThan(0);
          } else {
            expect(c0).toBeNull();
          }
          expect(attempts.mock.calls.length).toBeLessThanOrEqual(2 * n);
        } finally {
          attempts.mockRestore();
        }
      },
    );

    it("reads no const from a file it does not include (#1738)", () => {
      const lib = declare(`const u32 SIZE <- 4;`, "lib.cnx");
      const use = declare(`u32 unrelated <- 1;`, "use.cnx");

      const program = Program.build([lib, use], { cppMode: false });

      expect(
        constantAt(program, "use.cnx", "SIZE", { line: 1, column: 0 }),
      ).toBeNull();
    });

    it("keys a scope's const by its declaration, never by a bare name two scopes share (#1322, #1538)", () => {
      // `this.STEP` inside `Board` binds `Board__STEP`, and so does a bare
      // `STEP` written there. Two scopes declaring the same bare name must not
      // share one slot, and neither's bare name is a file-scope const.
      const lib = declare(
        `scope Board {\n    const u8 STEP <- 12;\n}\nscope Other {\n    const u8 STEP <- 3;\n}\nu32 after <- 1;`,
        "lib.cnx",
      );
      const program = Program.build([lib], { cppMode: false });
      const valueOf = (cName: string) =>
        program.constantOf({
          kind: "variable",
          symbol: program.symbolByCName(cName) as IVariableSymbol,
        })?.value;

      expect(valueOf("Board__STEP")).toBe(12);
      expect(valueOf("Other__STEP")).toBe(3);
      // At each scope's closing brace, after its const is declared (#1643)
      expect(
        constantAt(program, "lib.cnx", "STEP", { line: 3, column: 0 })?.value,
      ).toBe(12);
      expect(
        constantAt(program, "lib.cnx", "STEP", { line: 6, column: 0 })?.value,
      ).toBe(3);
      expect(
        constantAt(program, "lib.cnx", "STEP", { line: 7, column: 0 }),
      ).toBeNull();
    });

    it("is null for a non-const and for an unknown name", () => {
      const lib = declare(`mut u32 mutable <- 4;\nu32 after <- 1;`, "lib.cnx");
      const program = Program.build([lib], { cppMode: false });
      const at = { line: 2, column: 0, endLine: 2, endColumn: 0 };

      expect(constantAt(program, "lib.cnx", "mutable", at)).toBeNull();
      expect(
        constantAt(program, "lib.cnx", "nothingCalledThis", at),
      ).toBeNull();
    });

    it("gives a name that binds to a parameter no value, whatever a const of that name holds (#1664 review)", () => {
      // The const views held folded consts only, so the parameter `N` was
      // absent and the file-scope `N` answered for it.
      const lib = declare(
        `const u32 N <- 10;\nvoid f(u32 N) {\n    u32 x <- N;\n}\nu32 after <- 1;`,
        "lib.cnx",
      );
      const program = Program.build([lib], { cppMode: false });

      expect(
        constantAt(program, "lib.cnx", "N", { line: 3, column: 13 }),
      ).toBeNull();
      // NEGATIVE CONTROL: outside `f`, `N` is the const
      expect(
        constantAt(program, "lib.cnx", "N", { line: 5, column: 0 })?.value,
      ).toBe(10);
    });
  });

  describe("settled overflow bounds (ADR-044, #2602)", () => {
    /** Both bounds as `low..high`, or each one's kind when it has no value */
    const spelled = (bounds: IOverflowBounds | null): string => {
      if (bounds === null) return "none";
      const one = (bound: TSettledBound | null): string =>
        bound === null
          ? "unsettled"
          : bound.kind === "value"
            ? bound.digits
            : bound.kind;
      return `${one(bounds.low)}..${one(bounds.high)}`;
    };

    it("folds a variable's bounds through a const declared in another file", () => {
      const lib = declare(`u8 COUNT <- 20;`, "lib.cnx");
      const use = declare(
        `mut clamp(0, COUNT - 1) u8 channel <- 0;`,
        "use.cnx",
      );
      const program = Program.build(
        [lib, use],
        including({ "use.cnx": ["lib.cnx"] }),
      );
      const channel = find(program.symbolsInFile("use.cnx"), "channel");
      expect(SymbolGuards.isVariable(channel)).toBe(true);
      if (SymbolGuards.isVariable(channel)) {
        expect(spelled(channel.overflowBounds)).toBe("0..19");
      }
    });

    it("folds a struct field's, a result's and a parameter's", () => {
      const use = declare(
        [
          "u8 TOP <- 9;",
          "struct Mixer { clamp(0, 100) u8 level; u8 tag; }",
          "wrap(1, TOP) u8 next(clamp(2, TOP + 1) u8 step) { return step; }",
        ].join("\n"),
        "use.cnx",
      );
      const program = Program.build([use], { cppMode: false });
      const symbols = program.symbolsInFile("use.cnx");
      const mixer = find(symbols, "Mixer") as IStructSymbol;
      expect(spelled(mixer.fields.get("level")!.overflowBounds)).toBe("0..100");
      expect(spelled(mixer.fields.get("tag")!.overflowBounds)).toBe("none");
      const next = find(symbols, "next") as IFunctionSymbol;
      expect(spelled(next.returnOverflowBounds)).toBe("1..9");
      expect(spelled(next.parameters[0].overflowBounds)).toBe("2..10");
    });

    it("folds a local's where the local stands", () => {
      const use = declare(
        [
          "void run() {",
          "    u8 LIMIT <- 30;",
          "    mut wrap(10, LIMIT) u8 ring <- 12;",
          "    ring +<- 1;",
          "}",
        ].join("\n"),
        "use.cnx",
      );
      const program = Program.build([use], { cppMode: false });
      const ring = program.lexicalDeclarationAt("use.cnx", "ring", {
        line: 4,
        column: 4,
      });
      expect(spelled(ring?.overflowBounds ?? null)).toBe("10..30");
    });

    it("keeps why a bound has no value, for 2.1 to report (E0955)", () => {
      const use = declare(
        `mut u8 limit <- 9;\nmut clamp(0, limit) u8 index <- 0;`,
        "use.cnx",
      );
      const program = Program.build([use], { cppMode: false });
      const index = find(program.symbolsInFile("use.cnx"), "index");
      if (SymbolGuards.isVariable(index)) {
        expect(spelled(index.overflowBounds)).toBe("0..notConstant");
      }
    });

    it("finds each settled bounds by where it is written, a cast's included", () => {
      const use = declare(
        [
          "u8 TOP <- 50;",
          "mut clamp(0, TOP) u8 level <- 0;",
          "u8 cap(u8 raw) {",
          "    return (wrap(1, TOP - 1) u8)raw;",
          "}",
        ].join("\n"),
        "use.cnx",
      );
      const program = Program.build([use], { cppMode: false });
      // `(0, TOP)` opens at line 2 column 9; `(1, TOP - 1)` at line 4 column 16
      expect(
        spelled(program.overflowBoundsAt("use.cnx", { line: 2, column: 9 })),
      ).toBe("0..50");
      expect(
        spelled(program.overflowBoundsAt("use.cnx", { line: 4, column: 16 })),
      ).toBe("1..49");
      expect(
        program.overflowBoundsAt("use.cnx", { line: 1, column: 0 }),
      ).toBeNull();
    });

    it("leaves a declaration with no bounds as it was", () => {
      const use = declare(`mut wrap u8 plain <- 0;`, "use.cnx");
      const program = Program.build([use], { cppMode: false });
      expect(find(program.symbolsInFile("use.cnx"), "plain")).toBe(
        find(use.symbols, "plain"),
      );
    });
  });

  describe("resolved array dimensions", () => {
    it("replaces a dimension naming a const declared in ANOTHER file", () => {
      // A dimension left as an identifier makes the generated type
      // variably-modified, which MISRA C:2012 Rule 18.8 forbids -- and the
      // const being in a different file is why 1.3 could not resolve it.
      const lib = declare(`const u32 SIZE <- 4;`, "lib.cnx");
      const use = declare(`u32[SIZE] buffer;`, "use.cnx");

      const program = Program.build(
        [lib, use],
        including({ "use.cnx": ["lib.cnx"] }),
      );

      const buffer = find(program.symbolsInFile("use.cnx"), "buffer");
      expect(SymbolGuards.isVariable(buffer)).toBe(true);
      if (SymbolGuards.isVariable(buffer)) {
        expect(buffer.arrayDimensions).toEqual([4]);
      }
    });

    it("leaves a dimension naming a const in a file it does not include (#1738)", () => {
      // #1760 second review: the run-wide lookup sized this 4, over whatever
      // the file itself could see -- a header macro, in #1738's case
      const lib = declare(`const u32 SIZE <- 4;`, "lib.cnx");
      const use = declare(`u32[SIZE] buffer;`, "use.cnx");

      const program = Program.build([lib, use], { cppMode: false });

      const buffer = find(program.symbolsInFile("use.cnx"), "buffer");
      expect(SymbolGuards.isVariable(buffer)).toBe(true);
      if (SymbolGuards.isVariable(buffer)) {
        // Not the unseen file's value. #1175: it stays unresolved, which 2.1
        // rejects (E0427), where its source text used to reach the header
        expect(buffer.arrayDimensions).toEqual([UNRESOLVED_DIMENSION]);
      }
    });

    it("leaves a dimension whose name is not a const, and keeps the symbol identity", () => {
      // The negative control, and the identity check that pins the "allocates
      // nothing when nothing moved" claim -- a rebuild that always copied would
      // pass the assertion above and fail this one.
      // #1175: in a file that includes a header, a name nothing binds may be
      // a macro, so C evaluates it -- written as C, never as source text
      const use = declare(`u32[SOME_MACRO] buffer;\nu32[4] plain;`, "use.cnx");
      const program = Program.build([use], {
        cppMode: false,
        filesIncludingForeignHeaders: new Set(["use.cnx"]),
      });

      const rebuilt = find(program.symbolsInFile("use.cnx"), "buffer");
      if (SymbolGuards.isVariable(rebuilt)) {
        expect(rebuilt.arrayDimensions).toEqual(["SOME_MACRO"]);
      }
      // A symbol 1.3 already sized has nothing to settle, and is the same object
      expect(find(program.symbolsInFile("use.cnx"), "plain")).toBe(
        find(use.symbols, "plain"),
      );
    });

    // #1664 box 7: 1.4 is the one place a const-named dimension folds, for
    // every kind of declaration, with the consts visible where it is written
    const dimensionsOf = (source: string, name: string) => {
      const symbol = find(
        Program.build([declare(source, "a.cnx")], {
          cppMode: false,
        }).symbolsInFile("a.cnx"),
        name,
      );
      expect(SymbolGuards.isVariable(symbol)).toBe(true);
      return (symbol as IVariableSymbol).arrayDimensions;
    };

    it("folds a const derived from another const declared above it", () => {
      expect(
        dimensionsOf(`const u32 A <- 4;\nconst u32 B <- A;\nu8[B] g;`, "g"),
      ).toEqual([4]);
    });

    it("folds nothing from a const declared below the use (#1643, ADR-030)", () => {
      // `B` is not defined yet where `g` names it: E0427, and no size
      expect(
        dimensionsOf(`u8[B] g;\nconst u32 B <- A;\nconst u32 A <- 4;`, "g"),
      ).toEqual([UNRESOLVED_DIMENSION]);
    });

    it("folds a scope member's dimension with its own scope's const (#1538)", () => {
      const twoScopes = (first: string, second: string) =>
        [first, second].join("\n");
      const small = "scope Small {\nconst u8 N <- 2;\npublic u8[N] t;\n}";
      const big = "scope Big {\nconst u8 N <- 10;\npublic u8[N] b;\n}";
      for (const source of [twoScopes(small, big), twoScopes(big, small)]) {
        expect(dimensionsOf(source, "t")).toEqual([2]);
        expect(dimensionsOf(source, "b")).toEqual([10]);
      }
    });

    it("lets a scope's own const shadow a file-scope one even when it does not fold (#1664 review)", () => {
      // `7 % 4` did not fold here, so the view of folded consts had no scope
      // `N` and gave the global's 1: `S__buf[1]` for a program whose `S.N`
      // is 3. #1175: it folds now, to the scope's own 3.
      expect(
        dimensionsOf(
          `u32 N <- 1;\nscope S {\nu32 N <- 7 % 4;\npublic u8[N] buf;\n}`,
          "buf",
        ),
      ).toEqual([3]);
      // And a scope `N` that has no value still shadows: never the global's 1
      expect(
        dimensionsOf(
          `u32 N <- 1;\nmut u32 seed <- 7;\nscope S {\nu32 N <- seed;\npublic u8[N] buf;\n}`,
          "buf",
        ),
      ).toEqual([UNRESOLVED_DIMENSION]);
    });

    it("folds a scope const with its own scope's names, wherever the scope declares them (#1664 review, #2275)", () => {
      expect(
        dimensionsOf(
          `const u32 N <- 4;\nscope S {\nconst u32 N <- 10;\nconst u32 M <- N;\npublic u8[M] buf;\n}`,
          "buf",
        ),
      ).toEqual([10]);
      // #2275: a scope declares its variables in any order, so above the
      // scope's `N` a bare `N` is still the scope's, and C is given `S__N`
      // above `S__M`
      expect(
        dimensionsOf(
          `const u32 N <- 4;\nscope S {\nconst u32 M <- N;\nconst u32 N <- 10;\npublic u8[M] buf;\n}`,
          "buf",
        ),
      ).toEqual([10]);
      // NEGATIVE CONTROL: `global.` names the file's
      expect(
        dimensionsOf(
          `const u32 N <- 4;\nscope S {\nconst u32 M <- global.N;\nconst u32 N <- 10;\npublic u8[M] buf;\n}`,
          "buf",
        ),
      ).toEqual([4]);
    });

    it("does not fold a result an operand's type cannot hold (#1664 review)", () => {
      // ADR-044: `A - 3` on a u8 is 0 in C, and `E + E` is 255
      expect(
        dimensionsOf(`const u8 A <- 2;\nconst u8 B <- A - 3;\nu8[B] g;`, "g"),
      ).toEqual([UNRESOLVED_DIMENSION]);
      expect(
        dimensionsOf(`const u8 E <- 200;\nconst u8 F <- E + E;\nu8[F] g;`, "g"),
      ).toEqual([UNRESOLVED_DIMENSION]);
      // Literal operands have no type of their own, so the const's declared
      // type is the one that must hold the result: C stores 260 in a u8 as 4
      expect(dimensionsOf(`const u8 X <- 250 + 10;\nu8[X] g;`, "g")).toEqual([
        UNRESOLVED_DIMENSION,
      ]);
      // NEGATIVE CONTROL: a result every operand's type holds
      expect(
        dimensionsOf(`const u8 A <- 2;\nconst u8 G <- A + 3;\nu8[G] g;`, "g"),
      ).toEqual([5]);
    });

    it("folds a struct field's dimension", () => {
      const program = Program.build(
        [declare(`const u32 A <- 4;\nstruct P {\n  u8[A] data;\n}`, "a.cnx")],
        { cppMode: false },
      );
      const struct = find(program.symbolsInFile("a.cnx"), "P");
      expect(SymbolGuards.isStruct(struct)).toBe(true);
      expect((struct as IStructSymbol).fields.get("data")?.dimensions).toEqual([
        4,
      ]);
    });

    it("folds a parameter's dimension", () => {
      const program = Program.build(
        [declare(`const u32 A <- 4;\nvoid f(u8[A] buf) {\n}`, "a.cnx")],
        { cppMode: false },
      );
      const fn = find(program.symbolsInFile("a.cnx"), "f");
      expect(SymbolGuards.isFunction(fn)).toBe(true);
      expect((fn as IFunctionSymbol).parameters[0].arrayDimensions).toEqual([
        4,
      ]);
    });
  });

  describe("a header array's composed bound (#2474)", () => {
    const samples = (
      arrayDimensions: ReadonlyArray<number | string>,
    ): TCSymbol => ({
      kind: "variable",
      name: "samples",
      sourceFile: "/a.h",
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      type: "uint8_t",
      isConst: false,
      isArray: true,
      arrayDimensions,
    });
    const dimensionOf = (
      declared: ReadonlyArray<ReadonlyArray<number | string>>,
      disputed: readonly string[],
    ) => {
      const symbol = find(
        Program.build(
          [declare(`u8[samples.type_element_count] copy;`, "a.cnx")],
          {
            cppMode: false,
            headerStructFields: new Map(),
            headerPathsByFile: new Map([["a.cnx", new Set(["/a.h"])]]),
            filesIncludingForeignHeaders: new Set(["a.cnx"]),
            foreign: {
              ...noForeign,
              c: declared.map(samples),
              disputedHeaders: new Set(disputed),
              unreadDimensions: new Map(),
            },
          },
        ).symbolsInFile("a.cnx"),
        "copy",
      );
      return (symbol as IVariableSymbol).arrayDimensions;
    };

    it("sizes a dimension from every declaration, in either order", () => {
      expect(dimensionOf([[""], [4]], [])).toEqual([4]);
      expect(dimensionOf([[4], [""]], [])).toEqual([4]);
    });

    it("leaves it unknown in a header its files read differently (#2514)", () => {
      // No size, as for any dimension without a value: 2.1 reports E0909,
      // and the property never reaches C as text
      expect(dimensionOf([[""], [4]], ["/a.h"])).toEqual([0]);
      // A first declaration with its size is that size there too
      expect(dimensionOf([[4], [""]], ["/a.h"])).toEqual([4]);
    });
  });

  describe("typesDeclaredIn", () => {
    // #1511: which kinds form a type used to be filtered inside
    // ExternalTypeHeaderBuilder, over whole symbols it was handed. The rule
    // moved here with the fact, so it is asserted here -- a mock at the old
    // site would have re-applied the rule and passed whether or not production
    // agreed with it.
    const cSymbol = (name: string, kind: string): TCSymbol =>
      ({
        name,
        kind,
        sourceFile: "types.h",
        span: { line: 1, column: 0 },
        visibility: "public",
      }) as unknown as TCSymbol;

    const typesIn = (
      kinds: ReadonlyArray<[string, string]>,
    ): ReadonlySet<string> =>
      Program.build([], {
        cppMode: false,
        headerStructFields: new Map(),
        foreign: {
          ...noForeign,
          c: kinds.map(([name, kind]) => cSymbol(name, kind)),
        },
      }).typesDeclaredIn("types.h");

    it.each([["struct"], ["type"], ["enum"], ["class"]])(
      "counts a %s as a type the header declares",
      (kind) => {
        expect(typesIn([["Named", kind]]).has("Named")).toBe(true);
      },
    );

    it.each([["function"], ["variable"]])(
      "does not count a %s as a type",
      (kind) => {
        expect(typesIn([["named", kind]]).has("named")).toBe(false);
      },
    );

    it("is empty for a file that declares no types", () => {
      expect(typesIn([["doSomething", "function"]]).size).toBe(0);
    });

    it("reports the types a cnx file declares under its own path", () => {
      const lib = declare(
        `struct Point { u32 x; } enum Color { RED }`,
        "lib.cnx",
      );
      const program = Program.build([lib], { cppMode: false });

      expect([...program.typesDeclaredIn("lib.cnx")].sort()).toEqual([
        "Color",
        "Point",
      ]);
    });

    it("reports a scope's types by the C names a header names them with", () => {
      // A header's signature says `Lib__Point`. Recorded as bare `Point`, no
      // include was found to declare it, so the header forward-declared it
      // after including lib.h -- a typedef redefinition C99 forbids -- and a
      // scoped `Data` could answer for a C typedef `Data` in another header.
      const lib = declare(
        `scope Lib { public struct Point { u32 x; } public enum Data { ONE } }`,
        "lib.cnx",
      );
      const program = Program.build([lib], { cppMode: false });

      expect([...program.typesDeclaredIn("lib.cnx")].sort()).toEqual([
        "Lib__Data",
        "Lib__Point",
      ]);
    });

    it("is empty for a file the program never saw", () => {
      expect(
        Program.build([], { cppMode: false }).typesDeclaredIn("absent.h").size,
      ).toBe(0);
    });
  });

  describe("an opaque parameter (#1722)", () => {
    // ADR-030: whether a parameter holds an opaque handle is decided ONCE, onto
    // the settled parameter. The `.c` signature, the `.c` call sites and the
    // `.h` prototype all read this stamp; none of them asks the type again, so
    // they cannot disagree about one parameter.
    const withFunction = (structTagsWithBodies: string[]) =>
      Program.build(
        [declare(`void use(Dev d, Dev[2] ds, Full f, u32 n) {\n}\n`, "a.cnx")],
        {
          cppMode: false,
          headerStructFields: new Map(),
          foreign: {
            ...noForeign,
            opaqueTypedefs: new Set(["Dev", "Full"]),
            typedefToTag: new Map([
              ["Dev", "_Dev"],
              ["Full", "_Full"],
            ]),
            macros: new Map(),
            macrosUnread: new Set<string>(),
            visibleMacros: new Map(),
            headerTexts: new Map(),
            memberMacros: new Map(),
            macroNames: new Set<string>(),
            integerTypes: new Map<string, string>(),
            disputedHeaders: new Set<string>(),
            unreadDimensions: new Map(),
            structTagsWithBodies: new Set(structTagsWithBodies),
          },
        },
      );

    const stampsOf = (program: ReturnType<typeof withFunction>) => {
      const use = program.symbolByCName("use");
      expect(use && SymbolGuards.isFunction(use)).toBe(true);
      return SymbolGuards.isFunction(use!)
        ? use.parameters.map((p) => [p.name, p.isOpaqueHandle === true])
        : [];
    };

    it("stamps a parameter of an opaque type, and an array of handles", () => {
      // `Full`'s tag receives a body, so it is complete and passes as any struct.
      expect(stampsOf(withFunction(["_Full"]))).toEqual([
        ["d", true],
        ["ds", true],
        ["f", false],
        ["n", false],
      ]);
    });

    it("control: a type whose tag received a body is not stamped", () => {
      expect(stampsOf(withFunction(["_Dev", "_Full"]))).toEqual([
        ["d", false],
        ["ds", false],
        ["f", false],
        ["n", false],
      ]);
    });
  });

  describe("a parameter's settled C name (#1290)", () => {
    // 1.4 pairs each function's parameters with its frame's, by position. A
    // frame that disagrees with its symbol would hand a parameter another's
    // C name, so the pairing asserts both the count and the order.
    const withFunctionFrame = (
      file: IFileSymbols,
      edit: (
        parameters: ReadonlyArray<ILocalDeclaration>,
      ) => ReadonlyArray<ILocalDeclaration>,
    ): IFileSymbols => {
      const rewrite = (frame: ILexicalFrame): ILexicalFrame => ({
        ...frame,
        declarations:
          frame.kind === "function"
            ? edit(frame.declarations)
            : frame.declarations,
        children: frame.children.map(rewrite),
      });
      return { ...file, lexicalScopes: rewrite(file.lexicalScopes) };
    };
    const source = "void use(u32 a, u32 b) {\n}\n";

    it("control: a frame that agrees with its symbol settles", () => {
      const program = Program.build(
        [withFunctionFrame(declare(source, "a.cnx"), (ps) => ps)],
        { cppMode: false },
      );
      const use = program.symbolByCName("use");
      expect(
        use && SymbolGuards.isFunction(use)
          ? use.parameters.map((p) => p.emittedName)
          : [],
      ).toEqual(["a", "b"]);
    });

    it("is an internal error when the frame misses a parameter", () => {
      const file = withFunctionFrame(declare(source, "a.cnx"), (ps) =>
        ps.slice(0, 1),
      );
      expect(() => Program.build([file], { cppMode: false })).toThrow(
        "a function's frame declares each of its parameters (use)",
      );
    });

    it("is an internal error when the frame names another parameter", () => {
      const file = withFunctionFrame(declare(source, "a.cnx"), (ps) =>
        ps.map((p) => (p.name === "b" ? { ...p, name: "c" } : p)),
      );
      expect(() => Program.build([file], { cppMode: false })).toThrow(
        "a function's frame declares its parameters in order (use)",
      );
    });
  });

  describe("isOpaqueType", () => {
    // #1511: resolved once when the artifact is built, from the RAW bookkeeping
    // the C collectors recorded. The rule itself is shared with SymbolTable via
    // OpaqueTypeResolution, so these assert the artifact applies it, not a
    // second copy of it.
    const withOpacity = (
      opaqueTypedefs: string[],
      typedefToTag: Array<[string, string]>,
      structTagsWithBodies: string[],
    ) =>
      Program.build([], {
        cppMode: false,
        headerStructFields: new Map(),
        foreign: {
          ...noForeign,
          opaqueTypedefs: new Set(opaqueTypedefs),
          typedefToTag: new Map(typedefToTag),
          macros: new Map(),
          macrosUnread: new Set<string>(),
          visibleMacros: new Map(),
          headerTexts: new Map(),
          memberMacros: new Map(),
          macroNames: new Set<string>(),
          integerTypes: new Map<string, string>(),
          disputedHeaders: new Set<string>(),
          unreadDimensions: new Map(),
          structTagsWithBodies: new Set(structTagsWithBodies),
        },
      });

    it("is opaque when the tag never received a body", () => {
      const program = withOpacity(
        ["widget_t"],
        [["widget_t", "_widget_t"]],
        [],
      );
      expect(program.isOpaqueType("widget_t")).toBe(true);
    });

    it("is not opaque once a body arrives for its tag", () => {
      // The cross-file case: the forward declaration and the definition can come
      // from different headers, which is why this cannot be decided per file.
      const program = withOpacity(
        ["widget_t"],
        [["widget_t", "_widget_t"]],
        ["_widget_t"],
      );
      expect(program.isOpaqueType("widget_t")).toBe(false);
    });

    it("is not opaque for a typedef nothing declared opaque", () => {
      expect(withOpacity([], [], []).isOpaqueType("widget_t")).toBe(false);
    });

    it("treats an empty tag as no tag, so a body cannot cancel it", () => {
      // Negative control for the guard's shape: it is truthy, not an undefined
      // check, so "" never matches a tag that has a body.
      const program = withOpacity(["widget_t"], [["widget_t", ""]], [""]);
      expect(program.isOpaqueType("widget_t")).toBe(true);
    });

    it("reports every resolved opaque typedef", () => {
      const program = withOpacity(
        ["widget_t", "obj_t"],
        [
          ["widget_t", "_widget_t"],
          ["obj_t", "_obj_t"],
        ],
        ["_obj_t"],
      );
      expect([...program.opaqueTypes()]).toEqual(["widget_t"]);
    });
  });

  describe("resolveFunction (#1698)", () => {
    // Where a bare call's lookup starts is decided here, once: the typer and
    // the C name a call is emitted under pass the scope path they stand in,
    // and used to derive the start scope from it themselves.
    const program = (): ReturnType<typeof Program.build> =>
      Program.build(
        [
          declare(
            `u32 get() { return 1; }
u32 other() { return 2; }
scope Gauge {
  u8 get() { return 3; }
}`,
            "a.cnx",
          ),
        ],
        { cppMode: false, registry },
      );

    it("finds a scope's own function before a global of the same name", () => {
      expect(
        program().resolveFunction("a.cnx", "get", "Gauge")?.scopePath,
      ).toBe("Gauge");
    });

    it("walks out to the global scope from inside a scope", () => {
      expect(program().resolveFunction("a.cnx", "other", "Gauge")?.name).toBe(
        "other",
      );
    });

    it("starts at the global scope at file scope", () => {
      expect(program().resolveFunction("a.cnx", "get", "")?.scopePath).toBe("");
    });
  });

  // #2275: a later part of a scope hides no global from the scope's home
  // #2275: a function of a scope is called from every part, so the first part
  // sees `get` of the later one, and it hides the file's own (ADR-057)
  it("resolves a call among the functions the calling file sees", () => {
    const program = Program.build(
      [
        declare("scope Dev { public u8 get() { return 1; } }", "part.cnx"),
        declare("u8 get() { return 2; }\nscope Dev { }", "user.cnx"),
        declare("u8 other() { return 3; }", "includer.cnx"),
      ],
      {
        ...including({ "includer.cnx": ["part.cnx"] }, [
          "user.cnx",
          "part.cnx",
          "includer.cnx",
        ]),
        symbolTable: new SymbolTable(),
        registry,
      },
    );

    expect(program.resolveFunction("user.cnx", "get", "Dev")?.scopePath).toBe(
      "Dev",
    );
    expect(program.resolveFunction("user.cnx", "get", "")?.scopePath).toBe("");
    expect(
      program.resolveFunction("includer.cnx", "get", "Dev")?.scopePath,
    ).toBe("Dev");
    expect(program.resolveFunction("includer.cnx", "get", "")).toBeNull();
  });

  // #2275: the parts of a scope see the parts before them with no include
  it("resolves a call to a function an earlier part of the scope declares", () => {
    const program = Program.build(
      [
        declare("scope Dev { public u8 get() { return 1; } }", "part.cnx"),
        declare("u8 get() { return 2; }\nscope Dev { }", "user.cnx"),
      ],
      {
        ...including({}, ["part.cnx", "user.cnx"]),
        symbolTable: new SymbolTable(),
        registry,
      },
    );

    expect(program.resolveFunction("user.cnx", "get", "Dev")?.scopePath).toBe(
      "Dev",
    );
    // The home does not see itself through a later part
    expect(program.resolveFunction("part.cnx", "get", "")).toBeNull();
  });

  it("names the files of a scope's earlier parts for a later part, and none for the home (#2275)", () => {
    const program = Program.build(
      [
        declare("scope Dev { public u8 get() { return 1; } }", "part.cnx"),
        declare("scope Dev { public u8 more() { return 2; } }", "user.cnx"),
      ],
      {
        ...including({}, ["part.cnx", "user.cnx"]),
        symbolTable: new SymbolTable(),
        registry,
      },
    );

    expect(program.earlierPartFilesOf("user.cnx")).toEqual(["part.cnx"]);
    expect(program.earlierPartFilesOf("part.cnx")).toEqual([]);
    expect(program.earlierPartFilesOf("other.cnx")).toEqual([]);
  });

  it("names the files of a scope's later parts for an earlier part, and none for the last (#2275)", () => {
    const program = Program.build(
      [
        declare("scope Dev { public u8 get() { return 1; } }", "part.cnx"),
        declare("scope Dev { public u8 level <- 2; }", "user.cnx"),
      ],
      {
        ...including({}, ["part.cnx", "user.cnx"]),
        symbolTable: new SymbolTable(),
        registry,
      },
    );

    expect(program.laterPartFilesOf("part.cnx")).toEqual(["user.cnx"]);
    expect(program.laterPartFilesOf("user.cnx")).toEqual([]);
    expect(program.laterPartFilesOf("other.cnx")).toEqual([]);
  });

  // #2275: a scope's variable shadows a global of its name in every part of
  // the scope (ADR-057), whichever part the run reaches first
  describe.each([
    ["an earlier part", ["limits.cnx", "speed.cnx"]],
    ["a later part", ["speed.cnx", "limits.cnx"]],
  ])("a scope variable that %s declares", (_which, reachOrder) => {
    const speed = `u32 LIMIT <- 8;
scope Motor {
    public u32 limit() { return LIMIT; }
}`;
    const build = (): ReturnType<typeof Program.build> =>
      Program.build(
        [
          declare("scope Motor { public u32 LIMIT <- 2; }", "limits.cnx"),
          declare(speed, "speed.cnx"),
        ],
        {
          ...including({}, reachOrder),
          symbolTable: new SymbolTable(),
          registry,
        },
      );
    const use = { line: 3, column: speed.split("\n")[2].indexOf("LIMIT;") };

    it("binds a bare name in the other part, ahead of a global of the name", () => {
      expect(build().bindValue("speed.cnx", null, "LIMIT", use)).toMatchObject({
        kind: "variable",
        symbol: { fullyQualifiedCName: "Motor__LIMIT" },
      });
    });

    it("leaves `global.` naming the global", () => {
      expect(
        build().bindValue("speed.cnx", "global", "LIMIT", use),
      ).toMatchObject({
        kind: "variable",
        symbol: { fullyQualifiedCName: "LIMIT" },
      });
    });
  });

  describe("ADR-006 and ADR-029 facts (#1825)", () => {
    // Derived by `build` from what 1.3 recorded, not handed in: no caller can
    // supply a stale or partial copy, which is how the test harness once
    // dropped the callback map.
    it("merges each file's parameter lists", () => {
      const program = Program.build(
        [
          declare(`void sink(u32 v) { v <- 1; }`, "b.cnx"),
          declare(
            `void forward(u32 v) { sink(v); }
             void reader(u32 v) { u32 y <- v; }`,
            "a.cnx",
          ),
        ],
        { cppMode: false, registry },
      );

      expect(program.functionParamLists().get("forward")).toEqual(["v"]);
      expect(program.functionParamLists().get("sink")).toEqual(["v"]);
    });

    it("derives which functions are used as callbacks, from the headers' typedefs", () => {
      const symbolTable = new SymbolTable();
      const typedef = (name: string, type: string): void =>
        symbolTable.addCSymbol({
          name,
          kind: "type",
          sourceLanguage: ESourceLanguage.C,
          sourceFile: "callbacks.h",
          span: TestSourceSpan.at(1),
          visibility: "public",
          type,
        });
      typedef("PointCallback", "void (*)(uint32_t)");
      typedef("Count", "uint32_t");

      const program = Program.build(
        [
          declare(
            `void on_point(u32 x) { u32 y <- x; }
             void counted(u32 x) { u32 y <- x; }
             void main() {
               PointCallback cb <- on_point;
               Count c <- counted;
             }`,
            "a.cnx",
          ),
        ],
        { cppMode: false, registry, symbolTable },
      );

      expect(program.callbackCompatibleFunctions().get("on_point")?.name).toBe(
        "PointCallback",
      );
      expect(program.callbackCompatibleFunctions().has("counted")).toBe(false);
    });
  });

  describe("a file settled with no run (#2036)", () => {
    // `lib/parseWithSymbols` holds one file and no run -- no mode, no target --
    // so it cannot build a program. It settled 1.3's symbols itself and
    // stopped at the type names: a const-sized array kept 1.3's placeholder
    // `0`, and no parameter received its emitted name.
    const source = [
      "const u8 N <- 4;",
      "u8[N] buffer;",
      "scope Motor {",
      "  void fill(u8[N] data) { }",
      "}",
      "",
    ].join("\n");

    const settledIn = (file: IFileSymbols): ReadonlyArray<TSymbol> => {
      const symbols = Program.settleFiles([file], {}).symbolsByFile.get(
        file.sourceFile,
      );
      expect(symbols).toBeDefined();
      return symbols!;
    };

    it("folds a const into an array dimension, as a run does", () => {
      const buffer = find(settledIn(declare(source, "a.cnx")), "buffer");
      expect(
        SymbolGuards.isVariable(buffer) ? buffer.arrayDimensions : null,
      ).toEqual([4]);
    });

    it("gives each parameter its emitted name and settled dimension", () => {
      const fill = find(settledIn(declare(source, "a.cnx")), "fill");
      expect(
        SymbolGuards.isFunction(fill)
          ? fill.parameters.map((p) => [p.emittedName, p.arrayDimensions])
          : null,
      ).toEqual([["data", [4]]]);
    });

    it("settles a file exactly as a program built over it holds it", () => {
      const settled = settledIn(declare(source, "a.cnx"));
      // A registry of its own: declaring `Motor` again into the first would
      // reopen the scope rather than declare it once
      registry = new SymbolRegistry();
      const program = Program.build([declare(source, "a.cnx")], {
        cppMode: false,
        registry,
      });
      expect(settled).toEqual(program.symbolsInFile("a.cnx"));
    });
  });

  describe("the query surface", () => {
    it("answers by canonical C name, by file, and lists its files", () => {
      const lib = declare(
        `scope Lib { public enum Mode { off, on } }`,
        "lib.cnx",
      );
      const use = declare(`u32 counter <- 0;`, "use.cnx");

      const program = Program.build([lib, use], { cppMode: false });

      expect(program.symbolByCName("Lib__Mode")?.name).toBe("Mode");
      expect(program.symbolByCName("NoSuchThing")).toBeUndefined();
      expect(program.symbolsInFile("no-such-file.cnx")).toEqual([]);
      expect(program.sourceFiles()).toEqual(["lib.cnx", "use.cnx"]);
    });

    it("knows every enum the program declares, wherever it was declared", () => {
      // #478: header generation asks this so it does not forward-declare an
      // enum an include already defines. Aggregating it as files accumulated
      // made the answer depend on topological order; asking the artifact cannot.
      const lib = declare(`enum Palette { red, green }`, "lib.cnx");
      const use = declare(
        `scope Ui { public enum Mode { off, on } }`,
        "use.cnx",
      );

      const program = Program.build([lib, use], { cppMode: false });

      expect(program.knownEnums().has("Palette")).toBe(true);
      expect(program.knownEnums().has("Ui__Mode")).toBe(true);
      expect(program.knownEnums().has("NotAnEnum")).toBe(false);
    });

    it("answers the run's mode it was built with, either way (#1428)", () => {
      // 1.1's answer, carried: a program never decides the mode itself.
      const file = (): ReturnType<typeof declare> =>
        declare(`u32 x <- 1;`, "a.cnx");

      expect(Program.build([file()], { cppMode: true }).cppMode()).toBe(true);
      expect(Program.build([file()], { cppMode: false }).cppMode()).toBe(false);
    });

    it("does not expose its raw tables", () => {
      // The store's own guard. `IProgram` declares functions only, so a caller
      // cannot reach the maps behind them -- which is the whole reason the
      // prior art chose "hide the collections" over gating them afterwards.
      const program = Program.build([declare(`u32 x <- 1;`, "a.cnx")], {
        cppMode: false,
      });
      const keys = Object.keys(program).sort();

      expect(keys).toEqual([
        "bindValue",
        "cTypeNameAt",
        "callAt",
        "callbackCompatibleFunctions",
        "callbackFunctions",
        "codeGenSymbolsFor",
        "conflicts",
        "constantOf",
        "constantTargetOf",
        "constantValueOf",
        "cppMode",
        "declarationOf",
        "declaredFromItselfAt",
        "earlierPartFilesOf",
        "enumBits",
        "enumMemberValues",
        "exportsOf",
        "externalStructFields",
        "functionParamLists",
        "headerIntegerType",
        "headerMacro",
        "headerMacrosUnread",
        "headerReadingIn",
        "hidesHeaderName",
        "isCallbackType",
        "isOpaqueType",
        "isScopeTypeVisibleFrom",
        "isTypeNameAt",
        "knownEnums",
        "laterPartFilesOf",
        "lexicalDeclarationAt",
        "lexicalFrameAt",
        "macroArgumentCount",
        "macroArgumentUse",
        "macroSplitsList",
        "mayBeHeaderName",
        "memberOf",
        "nominalCallbackTypes",
        "opaqueTypes",
        "overflowBoundsAt",
        "partsOfScope",
        "passByValueParams",
        "qualifiedTypeName",
        "resolveFunction",
        "scope",
        "scopePathOf",
        "scopeTypeOf",
        "scopeVariableRankOf",
        "seesHeaderMacro",
        "seesSymbol",
        "settledConstOf",
        "sourceFiles",
        "structRankOf",
        "symbolByCName",
        "symbolTable",
        "symbolTableFor",
        "symbolsInFile",
        "target",
        "typeNotUsableAt",
        "typesDeclaredIn",
        "visibleSiteOf",
      ]);
    });
  });
});
