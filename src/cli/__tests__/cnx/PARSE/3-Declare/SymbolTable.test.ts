/**
 * Unit tests for SymbolTable
 * Issue #221: Function parameters should not cause conflicts
 * ADR-055 Phase 7: Fully typed symbol storage using TSymbol, TCSymbol, TCppSymbol
 */
import UnreadBitWidth from "../../../../../cnx/utils/UnreadBitWidth";
import { describe, it, expect, beforeEach } from "vitest";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import TSymbol from "../../../../../cnx/types/symbols/TSymbol";
import IVariableSymbol from "../../../../../cnx/types/symbols/IVariableSymbol";
import IFunctionSymbol from "../../../../../cnx/types/symbols/IFunctionSymbol";
import IEnumSymbol from "../../../../../cnx/types/symbols/IEnumSymbol";
import TargetCatalogFile from "../../../../TargetCatalogFile";
import TTypeUtils from "../../../../../cnx/utils/TTypeUtils";
import TCSymbol from "../../../../../cnx/types/symbols/c/TCSymbol";
import TCppSymbol from "../../../../../cnx/types/symbols/cpp/TCppSymbol";
import TestSymbolUtils from "../../../../../cnx/PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import TVisibility from "../../../../../cnx/types/TVisibility";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";
import NodeFileSystem from "../../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import AnonymousStructName from "../../../../../cnx/utils/AnonymousStructName";
import type TMemberMacro from "../../../../../cnx/types/TMemberMacro";
import type TMacroExpansion from "../../../../../cnx/types/TMacroExpansion";

/**
 * The struct facts `declare` records into a fresh table as the declaration
 * of `header`, as that header's cache record holds them
 */
function cachedRecord(
  header: string,
  declare: (table: SymbolTable) => void,
): ReturnType<SymbolTable["serializeStructState"]> {
  const table = new SymbolTable();
  table.declaring(header, () => declare(table));
  return table.serializeStructState(header);
}

describe("SymbolTable", () => {
  let symbolTable: SymbolTable;

  beforeEach(() => {
    symbolTable = new SymbolTable();
  });

  // ========================================================================
  // TSymbol (cnx) Operations
  // ========================================================================

  describe("addTSymbol and getTSymbol", () => {
    it("should add and retrieve a TSymbol by name", () => {
      const symbol: IVariableSymbol = {
        ...TestSymbolUtils.base({
          kind: "variable",
          name: "myVar",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        nameSpan: TestSourceSpan.at(1),
        type: TTypeUtils.createPrimitive("u32"),
        isArray: false,
        isConst: false,
        isAtomic: false,
        isVolatile: false,
        overflowBehavior: "clamp",
        overflowBounds: null,
      };

      symbolTable.addTSymbol(symbol);
      const retrieved = symbolTable.getTSymbol("myVar");

      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe("myVar");
      expect(retrieved?.kind).toBe("variable");
    });

    it("should return undefined for non-existent symbol", () => {
      const retrieved = symbolTable.getTSymbol("nonExistent");
      expect(retrieved).toBeUndefined();
    });

    it("should return first symbol when multiple exist with same name", () => {
      symbolTable.addTSymbol({
        ...TestSymbolUtils.base({
          kind: "variable",
          name: "duplicate",
          scopePath: "",
          sourceFile: "first.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        nameSpan: TestSourceSpan.at(1),
        type: TTypeUtils.createPrimitive("u32"),
        isArray: false,
        isConst: false,
        isAtomic: false,
        isVolatile: false,
        overflowBehavior: "clamp",
        overflowBounds: null,
      });

      symbolTable.addTSymbol({
        ...TestSymbolUtils.base({
          kind: "variable",
          name: "duplicate",
          scopePath: "",
          sourceFile: "second.cnx",
          span: TestSourceSpan.at(5),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        nameSpan: TestSourceSpan.at(5),
        type: TTypeUtils.createPrimitive("u32"),
        isArray: false,
        isConst: false,
        isAtomic: false,
        isVolatile: false,
        overflowBehavior: "clamp",
        overflowBounds: null,
      });

      const retrieved = symbolTable.getTSymbol("duplicate");
      expect(retrieved?.sourceFile).toBe("first.cnx");
    });
  });

  describe("addTSymbols", () => {
    it("should add multiple TSymbols at once", () => {
      const symbols: TSymbol[] = [
        {
          ...TestSymbolUtils.base({
            kind: "variable",
            name: "var1",
            scopePath: "",
            sourceFile: "test.cnx",
            span: TestSourceSpan.at(1),
            sourceLanguage: ESourceLanguage.Cnx,
            visibility: "public",
          }),
          nameSpan: TestSourceSpan.at(1),
          type: TTypeUtils.createPrimitive("u32"),
          isArray: false,
          isConst: false,
          isAtomic: false,
          isVolatile: false,
          overflowBehavior: "clamp",
          overflowBounds: null,
        },
        {
          ...TestSymbolUtils.base({
            kind: "variable",
            name: "var2",
            scopePath: "",
            sourceFile: "test.cnx",
            span: TestSourceSpan.at(2),
            sourceLanguage: ESourceLanguage.Cnx,
            visibility: "public",
          }),
          nameSpan: TestSourceSpan.at(2),
          type: TTypeUtils.createPrimitive("i32"),
          isArray: false,
          isConst: false,
          isAtomic: false,
          isVolatile: false,
          overflowBehavior: "clamp",
          overflowBounds: null,
        },
      ];

      symbolTable.addTSymbols(symbols);

      expect(symbolTable.getTSymbol("var1")).toBeDefined();
      expect(symbolTable.getTSymbol("var2")).toBeDefined();
    });
  });

  // ========================================================================
  // TCSymbol (C) Operations
  // ========================================================================

  describe("addCSymbol and getCSymbol", () => {
    it("should add and retrieve a C symbol", () => {
      const symbol: TCSymbol = {
        kind: "function",
        name: "c_function",
        sourceFile: "test.h",
        span: TestSourceSpan.at(10),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        type: "int",
        parameters: [
          { name: "x", type: "int", isConst: false, isArray: false },
        ],
        parameterList: "int x",
      };

      symbolTable.addCSymbol(symbol);
      const retrieved = symbolTable.getCSymbol("c_function");

      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe("c_function");
      expect(retrieved?.kind).toBe("function");
      expect(retrieved?.sourceLanguage).toBe(ESourceLanguage.C);
    });
  });

  describe("seenFrom (#2474)", () => {
    const stateIn = (sourceFile: string, type: string): TCSymbol => ({
      kind: "variable",
      name: "state",
      sourceFile,
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      type,
      isConst: false,
      isArray: false,
    });
    const classIn = (sourceFile: string): TCppSymbol => ({
      kind: "class",
      hasAggregateShape: false,
      name: "Widget",
      unqualifiedName: "Widget",
      sourceFile,
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.Cpp,
      visibility: "public",
    });

    beforeEach(() => {
      symbolTable.addCSymbol(stateIn("/a.h", "volatile uint32_t"));
      symbolTable.addCSymbol(stateIn("/b.h", "uint32_t"));
      symbolTable.addCppSymbol(classIn("/a.hpp"));
      symbolTable.addCppSymbol(classIn("/b.hpp"));
    });

    it("resolves a name two headers declare to the reading file's own", () => {
      const fromB = symbolTable.seenFrom(new Set(["/b.h", "/b.hpp"]));
      expect(fromB.getCSymbol("state")?.sourceFile).toBe("/b.h");
      expect(fromB.getCppSymbol("Widget")?.sourceFile).toBe("/b.hpp");
      expect(fromB.getCOverloads("state").map((s) => s.sourceFile)).toEqual([
        "/b.h",
        "/a.h",
      ]);
      expect(fromB.getCppOverloads("Widget").map((s) => s.sourceFile)).toEqual([
        "/b.hpp",
        "/a.hpp",
      ]);
    });

    it("leaves the run-wide table and a file that sees neither unchanged", () => {
      symbolTable.seenFrom(new Set(["/b.h"]));
      expect(symbolTable.getCSymbol("state")?.sourceFile).toBe("/a.h");
      const fromNeither = symbolTable.seenFrom(new Set());
      expect(fromNeither.getCSymbol("state")?.sourceFile).toBe("/a.h");
    });

    it("shares the table's indexes, so a later symbol is seen too", () => {
      const fromC = symbolTable.seenFrom(new Set(["/c.h"]));
      symbolTable.addCSymbol(stateIn("/c.h", "uint8_t"));
      expect(fromC.getCSymbol("state")?.sourceFile).toBe("/c.h");
    });

    it("reads the table's struct state live, so a later mark is seen too", () => {
      const fromB = symbolTable.seenFrom(new Set(["/b.h"]));
      symbolTable.markOpaqueType("Handle");
      symbolTable.markPointerTypedef("HandleRef");
      expect(fromB.isOpaqueType("Handle")).toBe(true);
      expect(fromB.isPointerTypedef("HandleRef")).toBe(true);
    });

    // #2768: what a call reaches is the declarations its file's headers make
    it.each([
      [["/b.h"], ["/b.h"]],
      [
        ["/a.h", "/b.h"],
        ["/a.h", "/b.h"],
      ],
      // A C and a C++ declaration of one name are one pool
      [["/b.hpp"], ["/b.hpp"]],
      [
        ["/a.h", "/b.hpp"],
        ["/a.h", "/b.hpp"],
      ],
      // A file that sees none reads every one
      [[], ["/a.h", "/b.h", "/a.hpp", "/b.hpp"]],
    ])("reads a name's declarations from %j as %j", (headers, read) => {
      symbolTable.addCppSymbol({ ...classIn("/a.hpp"), name: "state" });
      symbolTable.addCppSymbol({ ...classIn("/b.hpp"), name: "state" });
      const view = symbolTable.seenFrom(new Set(headers));
      expect(
        view.getOverloadsReadByCName("state").map((s) => s.sourceFile),
      ).toEqual(read);
    });

    it("reads every declaration from the run-wide table", () => {
      expect(
        symbolTable.getOverloadsReadByCName("state").map((s) => s.sourceFile),
      ).toEqual(["/a.h", "/b.h"]);
      expect(symbolTable.getOverloadsReadByCName("nothing")).toEqual([]);
    });
  });

  describe("getStructLayout by header (#2736)", () => {
    // Two headers declare Gauge: /plain.h with plain fields, /packed.h with
    // bit-fields, whose layout cnx does not sum
    const declareGauge = (table: SymbolTable): void => {
      table.addStructField(
        "Gauge",
        "low",
        "uint8_t",
        undefined,
        undefined,
        "/plain.h",
      );
      table.addStructField(
        "Gauge",
        "low",
        "uint8_t",
        undefined,
        4,
        "/packed.h",
      );
    };

    beforeEach(() => {
      declareGauge(symbolTable);
      symbolTable.setStructLayout("Gauge", "bit-packed", "/packed.h");
    });

    it("reads the layout of the header whose fields a view reads", () => {
      const fromPlain = symbolTable.seenFrom(new Set(["/plain.h"]));
      const fromPacked = symbolTable.seenFrom(new Set(["/packed.h"]));
      expect(fromPlain.getStructLayout("Gauge")).toBeNull();
      expect(fromPacked.getStructLayout("Gauge")).toBe("bit-packed");
    });

    it("keeps the run-wide answer for the table and a view naming neither", () => {
      expect(symbolTable.getStructLayout("Gauge")).toBe("bit-packed");
      const fromNeither = symbolTable.seenFrom(new Set(["/other.h"]));
      expect(fromNeither.getStructLayout("Gauge")).toBe("bit-packed");
    });

    it("answers run-wide with any header's layout, whichever header came last", () => {
      // The run-wide fields merge every header's, so they sum only when
      // every declaration does: the layout recorded first stands, and a
      // header declaring Gauge plainly after it does not make the merge sum
      const packedFirst = new SymbolTable();
      packedFirst.addStructField(
        "Gauge",
        "low",
        "uint8_t",
        undefined,
        4,
        "/packed.h",
      );
      packedFirst.setStructLayout("Gauge", "bit-packed", "/packed.h");
      packedFirst.addStructField(
        "Gauge",
        "low",
        "uint8_t",
        undefined,
        undefined,
        "/plain.h",
      );
      expect(packedFirst.getStructLayout("Gauge")).toBe("bit-packed");
    });

    it("merges a cached header's layout beside the one the table holds", () => {
      symbolTable.restoreStructState(
        cachedRecord("/union.h", (cached) =>
          cached.setStructLayout("Gauge", "union", "/union.h"),
        ),
      );

      const fromUnion = symbolTable.seenFrom(new Set(["/union.h"]));
      const fromPacked = symbolTable.seenFrom(new Set(["/packed.h"]));
      symbolTable.addStructField(
        "Gauge",
        "low",
        "uint8_t",
        undefined,
        undefined,
        "/union.h",
      );
      expect(fromUnion.getStructLayout("Gauge")).toBe("union");
      expect(fromPacked.getStructLayout("Gauge")).toBe("bit-packed");
    });

    it("carries each header's layout across the cache round trip", () => {
      const warm = new SymbolTable();
      warm.restoreStructState(
        cachedRecord("/packed.h", (cached) =>
          cached.setStructLayout("Gauge", "bit-packed", "/packed.h"),
        ),
      );
      declareGauge(warm);
      const fromPlain = warm.seenFrom(new Set(["/plain.h"]));
      const fromPacked = warm.seenFrom(new Set(["/packed.h"]));
      expect(fromPlain.getStructLayout("Gauge")).toBeNull();
      expect(fromPacked.getStructLayout("Gauge")).toBe("bit-packed");
    });
  });

  describe("structMembersListed by header", () => {
    // Two headers declare Gauge: /plain.h whose fields are every member,
    // /macro.h with a member a macro writes, which its fields do not list
    beforeEach(() => {
      for (const header of ["/plain.h", "/macro.h"]) {
        symbolTable.addStructField(
          "Gauge",
          "low",
          "uint8_t",
          undefined,
          undefined,
          header,
        );
      }
      symbolTable.markStructMembersUnlisted("Gauge", "/macro.h");
    });

    it("reads the fact of the header whose fields a view reads", () => {
      expect(
        symbolTable
          .seenFrom(new Set(["/plain.h"]))
          .structMembersListed("Gauge"),
      ).toBe(true);
      expect(
        symbolTable
          .seenFrom(new Set(["/macro.h"]))
          .structMembersListed("Gauge"),
      ).toBe(false);
    });

    it("lists every member run-wide only when every header's declaration does", () => {
      expect(symbolTable.structMembersListed("Gauge")).toBe(false);
      expect(
        symbolTable
          .seenFrom(new Set(["/other.h"]))
          .structMembersListed("Gauge"),
      ).toBe(false);
      expect(symbolTable.structMembersListed("Unmarked")).toBe(true);
    });

    it("merges a cached header's fact beside the one the table holds", () => {
      symbolTable.restoreStructState(
        cachedRecord("/cached.h", (cached) =>
          cached.markStructMembersUnlisted("Gauge", "/cached.h"),
        ),
      );
      symbolTable.addStructField(
        "Gauge",
        "low",
        "uint8_t",
        undefined,
        undefined,
        "/cached.h",
      );
      const fromCached = symbolTable.seenFrom(new Set(["/cached.h"]));
      const fromMacro = symbolTable.seenFrom(new Set(["/macro.h"]));
      expect(fromCached.structMembersListed("Gauge")).toBe(false);
      expect(fromMacro.structMembersListed("Gauge")).toBe(false);
    });
  });

  describe("members a header's reading cannot vouch for (Devin, #2746)", () => {
    // /gauge.h declares Gauge, /pair.h declares Pair; neither header marks
    // its own member list or layout
    beforeEach(() => {
      symbolTable.addStructField(
        "Gauge",
        "SLOT_NAME",
        "uint8_t",
        undefined,
        undefined,
        "/gauge.h",
      );
      symbolTable.addStructField(
        "Pair",
        "left",
        "uint8_t",
        undefined,
        undefined,
        "/pair.h",
      );
    });

    // The reading file's compile expanded SLOT_NAME at every use /gauge.h
    // writes, unless a test says otherwise, so the macro was in force there
    const view = (
      effects: ReadonlyMap<string, TMemberMacro>,
      gauge: ReadonlyMap<string, TMacroExpansion> | null = new Map([
        ["SLOT_NAME", "everywhere"],
      ]),
    ) =>
      symbolTable.seenFrom(new Set(["/gauge.h", "/pair.h"]), {
        effects,
        expandedIn: new Map([
          ...(gauge === null ? [] : [["/gauge.h", gauge] as const]),
          ["/pair.h", new Map()],
        ]),
      });
    const reshapes: TMemberMacro = { effect: "reshapes" };
    const renames: TMemberMacro = { effect: "renames", name: "slot" };

    it("a member a macro renames is read under the name it expands to: the list and the length stand", () => {
      const renamed = view(new Map([["SLOT_NAME", renames]]));
      expect([...(renamed.getStructFields("Gauge")?.keys() ?? [])]).toEqual([
        "slot",
      ]);
      expect(renamed.getStructFieldInfo("Gauge", "slot")?.type).toBe("uint8_t");
      expect(renamed.structMembersListed("Gauge")).toBe(true);
      expect(renamed.getStructLayout("Gauge")).toBeNull();
      // The run-wide table, which no file's compiler reads, keeps the header's name
      expect([...(symbolTable.getStructFields("Gauge")?.keys() ?? [])]).toEqual(
        ["SLOT_NAME"],
      );
      // NEGATIVE CONTROL: a struct no macro names keeps both
      expect(renamed.structMembersListed("Pair")).toBe(true);
      expect(renamed.getStructLayout("Pair")).toBeNull();
    });

    it("a member a macro reshapes: neither the list nor the length stands", () => {
      const reshaped = view(new Map([["SLOT_NAME", reshapes]]));
      expect(reshaped.structMembersListed("Gauge")).toBe(false);
      expect(reshaped.getStructLayout("Gauge")).toBe("unrecorded-member");
    });

    it("a macro the compile expanded nowhere in the header came after the member: it hides it, and the list and the length stand", () => {
      for (const effect of [renames, reshapes]) {
        const late = view(new Map([["SLOT_NAME", effect]]), new Map());
        expect([...(late.getStructFields("Gauge")?.keys() ?? [])]).toEqual([
          "SLOT_NAME",
        ]);
        expect(late.structMembersListed("Gauge")).toBe(true);
        expect(late.getStructLayout("Gauge")).toBeNull();
      }
    });

    it("a macro whose expansion can hold its own name: whether it was in force is unknown, wherever the compile expanded it", () => {
      const unknown: TMemberMacro = { effect: "unknown" };
      for (const gauge of [
        new Map(),
        new Map<string, TMacroExpansion>([["SLOT_NAME", "everywhere"]]),
      ]) {
        const doubted = view(new Map([["SLOT_NAME", unknown]]), gauge);
        expect([...(doubted.getStructFields("Gauge")?.keys() ?? [])]).toEqual([
          "SLOT_NAME",
        ]);
        expect(doubted.structMembersListed("Gauge")).toBe(false);
        expect(doubted.getStructLayout("Gauge")).toBe("unrecorded-member");
      }
    });

    it("a macro expanded at some of the header's uses, or in a header the compile did not read, reshapes", () => {
      const partly = view(
        new Map([["SLOT_NAME", renames]]),
        new Map([["SLOT_NAME", "in-part"]]),
      );
      const unread = view(new Map([["SLOT_NAME", renames]]), null);
      for (const doubted of [partly, unread]) {
        expect([...(doubted.getStructFields("Gauge")?.keys() ?? [])]).toEqual([
          "SLOT_NAME",
        ]);
        expect(doubted.structMembersListed("Gauge")).toBe(false);
        expect(doubted.getStructLayout("Gauge")).toBe("unrecorded-member");
      }
    });

    it("a macro the reading file does not see changes nothing", () => {
      const unseen = view(new Map([["OTHER_NAME", reshapes]]));
      expect(unseen.structMembersListed("Gauge")).toBe(true);
      expect(unseen.getStructLayout("Gauge")).toBeNull();
      expect(symbolTable.structMembersListed("Gauge")).toBe(true);
    });

    it("a struct in a header the files read differently: neither stands, in a view or run-wide", () => {
      symbolTable.markDisputedHeaders(new Set(["/gauge.h"]));
      const plain = view(new Map());
      expect(plain.structMembersListed("Gauge")).toBe(false);
      expect(plain.getStructLayout("Gauge")).toBe("disputed");
      expect(symbolTable.getStructLayout("Gauge")).toBe("disputed");
      // NEGATIVE CONTROL: a header the files read alike
      expect(plain.structMembersListed("Pair")).toBe(true);
      expect(plain.getStructLayout("Pair")).toBeNull();
    });

    it("a layout the header recorded comes first", () => {
      symbolTable.setStructLayout("Gauge", "union", "/gauge.h");
      symbolTable.markDisputedHeaders(new Set(["/gauge.h"]));
      expect(view(new Map()).getStructLayout("Gauge")).toBe("union");
    });
  });

  describe("getStructDeclaration by header (#2061)", () => {
    // Two headers declare Gauge with different fields; a diagnostic about
    // them names the declaration the fields a view reads came from
    beforeEach(() => {
      for (const [path, body] of [
        ["/plain.h", "uint8_t low;"],
        ["/wide.h", "uint8_t low; uint8_t high;"],
      ]) {
        const tree = HeaderParser.parseC(
          `typedef struct { ${body} } Gauge;`,
        ).syntax;
        symbolTable.addCSymbols(
          CResolver.resolve(tree!, path, symbolTable).symbols,
        );
      }
    });

    it("names the declaration in the header whose fields a view reads", () => {
      for (const path of ["/plain.h", "/wide.h"]) {
        const view = symbolTable.seenFrom(new Set([path]));
        expect(view.getStructDeclaration("Gauge")?.sourceFile).toBe(path);
      }
    });

    it("names the first header's run-wide, and none for an unread name", () => {
      expect(symbolTable.getStructDeclaration("Gauge")?.sourceFile).toBe(
        "/plain.h",
      );
      expect(symbolTable.getStructDeclaration("Missing")).toBeNull();
    });

    it("gives the header whose fields a view reads, run-wide the first", () => {
      for (const path of ["/plain.h", "/wide.h"]) {
        expect(
          symbolTable.seenFrom(new Set([path])).getStructHeader("Gauge"),
        ).toBe(path);
      }
      expect(symbolTable.getStructHeader("Gauge")).toBe("/plain.h");
      expect(symbolTable.getStructHeader("Missing")).toBeNull();
    });

    it("gives the header of a struct with no name, which has no declaration", () => {
      const tree = HeaderParser.parseC(
        "typedef struct { struct { uint8_t lo; } part; } Nest;",
      ).syntax;
      symbolTable.addCSymbols(
        CResolver.resolve(tree!, "/nest.h", symbolTable).symbols,
      );
      const unnamed = symbolTable
        .getStructNamesByFile("/nest.h")
        .filter((name) => AnonymousStructName.is(name));
      expect(unnamed).toHaveLength(1);
      expect(symbolTable.getStructHeader(unnamed[0])).toBe("/nest.h");
      expect(symbolTable.getStructDeclaration(unnamed[0])).toBeNull();
    });
  });

  describe("indexBoundsOf (#2474)", () => {
    const arrayIn = (
      sourceFile: string,
      arrayDimensions: ReadonlyArray<number | string> | undefined,
    ): Extract<TCSymbol, { kind: "variable" }> => ({
      kind: "variable",
      name: "samples",
      sourceFile,
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      type: "uint8_t",
      isConst: false,
      isArray: true,
      arrayDimensions,
    });

    it("gives an unsized first declaration a redeclaration's bound", () => {
      symbolTable.addCSymbol(arrayIn("/a.h", [""]));
      symbolTable.addCSymbol(arrayIn("/a.h", [4]));
      expect(symbolTable.indexBoundsOf("samples")).toEqual([4]);
      const first = symbolTable.getCSymbol("samples");
      expect(first?.kind === "variable" && first.arrayDimensions).toEqual([4]);
    });

    it("keeps a sized first declaration as written", () => {
      const sized = arrayIn("/a.h", [4]);
      symbolTable.addCSymbol(sized);
      symbolTable.addCSymbol(arrayIn("/a.h", [""]));
      expect(symbolTable.getCSymbol("samples")).toBe(sized);
    });

    it("leaves the value unsized in a header its files read differently (#2514)", () => {
      symbolTable.addCSymbol(arrayIn("/a.h", [""]));
      symbolTable.addCSymbol(arrayIn("/a.h", [4]));
      symbolTable.markDisputedHeaders(new Set(["/a.h"]));
      expect(symbolTable.getDisputedHeaders()).toEqual(new Set(["/a.h"]));
      const first = symbolTable.getCSymbol("samples");
      expect(first?.kind === "variable" && first.arrayDimensions).toEqual([""]);
      expect(symbolTable.indexBoundsOf("samples")).toEqual([4]);
    });

    it("names a dispute only in the reading file's own headers (#2514)", () => {
      symbolTable.addCSymbol(arrayIn("/a.h", [""]));
      symbolTable.addCSymbol(arrayIn("/b.h", [""]));
      symbolTable.markDisputedHeaders(new Set(["/a.h"]));
      expect(
        symbolTable.seenFrom(new Set(["/a.h"])).inDisputedHeader("samples"),
      ).toBe(true);
      expect(
        symbolTable.seenFrom(new Set(["/b.h"])).inDisputedHeader("samples"),
      ).toBe(false);
      expect(symbolTable.inDisputedHeader("absent")).toBe(false);
    });

    it("composes only the reading file's own headers' declarations", () => {
      symbolTable.addCSymbol(arrayIn("/a.h", [""]));
      symbolTable.addCSymbol(arrayIn("/b.h", [""]));
      symbolTable.addCSymbol(arrayIn("/b.h", [8]));
      symbolTable.addCSymbol(arrayIn("/a.h", [4]));
      expect(
        symbolTable.seenFrom(new Set(["/b.h"])).indexBoundsOf("samples"),
      ).toEqual([8]);
      expect(
        symbolTable.seenFrom(new Set(["/a.h"])).indexBoundsOf("samples"),
      ).toEqual([4]);
    });

    it("reads a C++ header's array when no C header declares the name", () => {
      symbolTable.addCppSymbol({
        kind: "variable",
        name: "frames",
        unqualifiedName: "frames",
        sourceFile: "/a.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        type: "uint8_t",
        isConst: false,
        isArray: true,
        arrayDimensions: [3, 2],
      });
      expect(symbolTable.indexBoundsOf("frames")).toEqual([3, 2]);
    });

    it("has no bounds for a name that is not a header array", () => {
      symbolTable.addCSymbol({
        ...arrayIn("/a.h", undefined),
        name: "count",
        isArray: false,
      });
      expect(symbolTable.indexBoundsOf("count")).toBeUndefined();
      expect(symbolTable.indexBoundsOf("missing")).toBeUndefined();
    });
  });

  // ========================================================================
  // TCppSymbol (C++) Operations
  // ========================================================================

  describe("addCppSymbol and getCppSymbol", () => {
    it("should add and retrieve a C++ symbol", () => {
      const symbol: TCppSymbol = {
        kind: "class",
        hasAggregateShape: false,
        name: "MyClass",
        unqualifiedName: "MyClass",
        sourceFile: "test.hpp",
        span: TestSourceSpan.at(5),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
      };

      symbolTable.addCppSymbol(symbol);
      const retrieved = symbolTable.getCppSymbol("MyClass");

      expect(retrieved).toBeDefined();
      expect(retrieved?.name).toBe("MyClass");
      expect(retrieved?.kind).toBe("class");
      expect(retrieved?.sourceLanguage).toBe(ESourceLanguage.Cpp);
    });

    it("finds a member by its owner and unqualified name (#2116)", () => {
      const at = {
        sourceFile: "test.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
      } as const;
      symbolTable.addCppSymbol({
        ...at,
        kind: "namespace",
        name: "Outer",
        unqualifiedName: "Outer",
      });
      symbolTable.addCppSymbol({
        ...at,
        kind: "class",
        hasAggregateShape: false,
        name: "Outer::Widget",
        unqualifiedName: "Widget",
        parent: "Outer",
      });

      expect(symbolTable.getCppMembers(undefined, "Outer")[0]?.name).toBe(
        "Outer",
      );
      expect(symbolTable.getCppMembers("Outer", "Widget")[0]?.name).toBe(
        "Outer::Widget",
      );
      expect(symbolTable.getCppMembers(undefined, "Widget")).toEqual([]);
    });
  });

  // ========================================================================
  // Cross-Language Operations
  // ========================================================================

  describe("getAllSymbols", () => {
    it("should return symbols from all languages", () => {
      symbolTable.addTSymbol({
        ...TestSymbolUtils.base({
          kind: "variable",
          name: "cnxVar",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        nameSpan: TestSourceSpan.at(1),
        type: TTypeUtils.createPrimitive("u32"),
        isArray: false,
        isConst: false,
        isAtomic: false,
        isVolatile: false,
        overflowBehavior: "clamp",
        overflowBounds: null,
      });

      symbolTable.addCSymbol({
        kind: "variable",
        name: "cVar",
        sourceFile: "test.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        type: "int",
      });

      symbolTable.addCppSymbol({
        kind: "variable",
        name: "cppVar",
        unqualifiedName: "cppVar",
        sourceFile: "test.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        type: "int",
      });

      const all = symbolTable.getAllSymbols();
      expect(all).toHaveLength(3);
    });
  });

  describe("getOverloads", () => {
    it("should return overloads from all languages", () => {
      symbolTable.addTSymbol({
        ...TestSymbolUtils.base({
          kind: "function",
          name: "process",
          scopePath: "",
          sourceFile: "test.cnx",
          span: TestSourceSpan.at(1),
          sourceLanguage: ESourceLanguage.Cnx,
          visibility: "public",
        }),
        returnType: TTypeUtils.createPrimitive("void"),
        returnOverflowBehavior: "clamp",
        returnOverflowBounds: null,
        parameters: [],
        visibility: "public",
      } as IFunctionSymbol);

      symbolTable.addCppSymbol({
        kind: "function",
        name: "process",
        unqualifiedName: "process",
        sourceFile: "test.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        type: "void",
        parameters: [
          { name: "x", type: "int", isConst: false, isArray: false },
        ],
      });

      const overloads = symbolTable.getOverloads("process");
      expect(overloads).toHaveLength(2);
    });
  });

  // ========================================================================
  // Conflict Detection
  // ========================================================================

  // ========================================================================
  // Struct Field Information
  // ========================================================================

  describe("struct fields", () => {
    it("should add and retrieve struct field information", () => {
      symbolTable.addStructField(
        "Point",
        "x",
        "int",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Point",
        "y",
        "int",
        undefined,
        undefined,
        "test.h",
      );

      expect(symbolTable.getStructFields("Point")?.get("x")?.type).toBe("int");
      expect(symbolTable.getStructFields("Point")?.get("y")?.type).toBe("int");
    });

    it("should return undefined for non-existent struct or field", () => {
      expect(
        symbolTable.getStructFields("NonExistent")?.get("x")?.type,
      ).toBeUndefined();
    });

    // #2494: a width written as an expression is settled once, where read
    it("settles a bit-field width it can read, and keeps one it cannot", () => {
      symbolTable.addStructField(
        "Reg",
        "sum",
        "uint32_t",
        undefined,
        "1+2",
        "reg.h",
      );
      symbolTable.addStructField(
        "Reg",
        "odd",
        "uint32_t",
        undefined,
        "W",
        "reg.h",
      );
      symbolTable.addStructField(
        "Reg",
        "lit",
        "uint32_t",
        undefined,
        4,
        "reg.h",
      );
      symbolTable.addStructField(
        "Reg",
        "whole",
        "uint32_t",
        undefined,
        undefined,
        "reg.h",
      );
      const seen: string[] = [];
      symbolTable.settleBitFieldWidths((text) => {
        seen.push(text);
        return text === "1+2" ? 3 : UnreadBitWidth.unreadable();
      });
      const fields = symbolTable.getStructFields("Reg");
      expect(fields?.get("sum")?.bitWidth).toBe(3);
      expect(fields?.get("odd")?.bitWidth).toBe("W");
      expect(fields?.get("odd")?.bitWidthUnread).toEqual(
        UnreadBitWidth.unreadable(),
      );
      expect(fields?.get("lit")?.bitWidth).toBe(4);
      expect(fields?.get("whole")?.bitWidth).toBeUndefined();
      // #2474: the declaring header's own entry, which a file's view reads
      expect(
        symbolTable.getStructFieldsDeclaredIn("Reg", "reg.h")?.get("sum")
          ?.bitWidth,
      ).toBe(3);
      // each width once for the run-wide record, once for its own header
      expect(seen).toEqual(["1+2", "W", "1+2", "W"]);
    });

    it("should get all fields for a struct", () => {
      symbolTable.addStructField(
        "Point",
        "x",
        "int",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Point",
        "y",
        "int",
        undefined,
        undefined,
        "test.h",
      );

      const fields = symbolTable.getStructFields("Point");
      expect(fields?.size).toBe(2);
    });

    it("Issue #981: addCSymbol should register struct fields with macro dimensions", () => {
      // When a C struct with macro-sized array fields is added via addCSymbol,
      // the fields should be registered in structFields for the operand typer's field lookups
      const cStructSymbol: TCSymbol = {
        kind: "struct",
        name: "msg_t",
        sourceFile: "fake_lib.h",
        span: TestSourceSpan.at(5),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        isUnion: false,
        fields: new Map([
          [
            "data",
            { name: "data", type: "uint8_t", arrayDimensions: ["BUF_SIZE"] },
          ],
        ]),
      };

      symbolTable.addCSymbol(cStructSymbol);

      // Struct fields should now be registered
      const fields = symbolTable.getStructFields("msg_t");
      expect(fields).toBeDefined();
      expect(fields?.size).toBe(1);

      // Field info should include the macro-sized array dimension
      const dataField = symbolTable.getStructFieldInfo("msg_t", "data");
      expect(dataField).toBeDefined();
      expect(dataField?.type).toBe("uint8_t");
      expect(dataField?.arrayDimensions).toEqual(["BUF_SIZE"]);
    });
  });

  // ========================================================================
  // Needs Struct Keyword Tracking
  // ========================================================================

  describe("needsStructKeyword", () => {
    /** `cfg` as `header` declares it: a tag with no typedef, or not */
    const cfgIn = (header: string, needsStructKeyword: boolean): TCSymbol => ({
      kind: "struct",
      name: "cfg",
      sourceFile: header,
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      isUnion: false,
      needsStructKeyword,
    });

    it("answers by a struct's own declaration", () => {
      symbolTable.addCSymbol({ ...cfgIn("/raw.h", true), name: "RawStruct" });
      symbolTable.addCSymbol({
        ...cfgIn("/aliased.h", false),
        name: "AliasedStruct",
      });

      expect(symbolTable.checkNeedsStructKeyword("RawStruct")).toBe(true);
      expect(symbolTable.checkNeedsStructKeyword("AliasedStruct")).toBe(false);
      expect(symbolTable.checkNeedsStructKeyword("OtherStruct")).toBe(false);
    });

    it("answers a file by the declaration its own headers make (#2745)", () => {
      symbolTable.addCSymbol(cfgIn("/tagged.h", true));
      symbolTable.addCSymbol(cfgIn("/aliased.h", false));

      expect(
        symbolTable
          .seenFrom(new Set(["/aliased.h"]))
          .checkNeedsStructKeyword("cfg"),
      ).toBe(false);
      expect(
        symbolTable
          .seenFrom(new Set(["/tagged.h"]))
          .checkNeedsStructKeyword("cfg"),
      ).toBe(true);
    });

    it("control: a reader that sees neither header reads every declaration", () => {
      symbolTable.addCSymbol(cfgIn("/aliased.h", false));
      symbolTable.addCSymbol(cfgIn("/tagged.h", true));

      expect(symbolTable.checkNeedsStructKeyword("cfg")).toBe(true);
      expect(
        symbolTable.seenFrom(new Set()).checkNeedsStructKeyword("cfg"),
      ).toBe(true);
    });
  });

  // ========================================================================
  // Enum Bit Width Tracking
  // ========================================================================

  describe("enumBitWidth", () => {
    it("should track enum bit widths", () => {
      symbolTable.addEnumBitWidth("SmallEnum", 8);
      symbolTable.addEnumBitWidth("LargeEnum", 32);

      expect(symbolTable.getEnumBitWidth("SmallEnum")).toBe(8);
      expect(symbolTable.getEnumBitWidth("LargeEnum")).toBe(32);
      expect(symbolTable.getEnumBitWidth("UnknownEnum")).toBeUndefined();
    });
  });

  // ========================================================================
  // Opaque Type Tracking (Issue #948)
  // ========================================================================

  describe("Opaque Type Tracking", () => {
    it("should mark and check opaque types", () => {
      symbolTable.markOpaqueType("widget_t");
      expect(symbolTable.isOpaqueType("widget_t")).toBe(true);
      expect(symbolTable.isOpaqueType("other_t")).toBe(false);
    });

    it("should resolve opaque type as non-opaque when struct tag has body", () => {
      // typedef struct _point point_t; → mark opaque + register alias
      symbolTable.markOpaqueType("point_t");
      symbolTable.registerStructTagAlias("_point", "point_t");
      expect(symbolTable.isOpaqueType("point_t")).toBe(true);

      // struct _point { int x; int y; }; → mark body
      symbolTable.markStructTagHasBody("_point");
      // Query-time resolution: no longer opaque
      expect(symbolTable.isOpaqueType("point_t")).toBe(false);
    });

    it("should keep opaque type when no body found for struct tag", () => {
      symbolTable.markOpaqueType("handle_t");
      symbolTable.registerStructTagAlias("_handle", "handle_t");
      // No markStructTagHasBody call → stays opaque
      expect(symbolTable.isOpaqueType("handle_t")).toBe(true);
    });

    it("should get all opaque types", () => {
      symbolTable.markOpaqueType("handle_t");
      symbolTable.markOpaqueType("context_t");
      const all = symbolTable.getAllOpaqueTypes();
      expect(all).toContain("handle_t");
      expect(all).toContain("context_t");
      expect(all).toHaveLength(2);
    });

    it("should restore opaque types from cache", () => {
      // Issue #1225: round-trip through the real serializer rather than a
      // hand-built payload -- a payload the production path never writes can
      // pass while the production path is broken.
      symbolTable.restoreStructState(
        cachedRecord("/cached.h", (source) => {
          source.markOpaqueType("widget_t");
          source.markOpaqueType("handle_t");
        }),
      );

      expect(symbolTable.isOpaqueType("widget_t")).toBe(true);
      expect(symbolTable.isOpaqueType("handle_t")).toBe(true);
      expect(symbolTable.getAllOpaqueTypes()).toHaveLength(2);
    });

    it("clearStructTagHasBody restores opacity for a phantom body (#985)", () => {
      symbolTable.markOpaqueType("obj_t");
      symbolTable.registerStructTagAlias("_obj", "obj_t");
      symbolTable.markStructTagHasBody("_obj"); // phantom body from a blob parse
      expect(symbolTable.isOpaqueType("obj_t")).toBe(false);

      symbolTable.clearStructTagHasBody("_obj");
      expect(symbolTable.isOpaqueType("obj_t")).toBe(true);
      expect(symbolTable.getAllStructTagsWithBodies()).not.toContain("_obj");
    });

    it("clearStructTagHasBody is a no-op when the tag has no body", () => {
      // Must not throw or spuriously mutate when the tag was never marked.
      expect(() => symbolTable.clearStructTagHasBody("_never")).not.toThrow();
      expect(symbolTable.getAllStructTagsWithBodies()).not.toContain("_never");
    });

    it("getStructTagForTypedef returns the aliased tag or undefined", () => {
      symbolTable.registerStructTagAlias("_lv_obj_t", "lv_obj_t");
      expect(symbolTable.getStructTagForTypedef("lv_obj_t")).toBe("_lv_obj_t");
      expect(symbolTable.getStructTagForTypedef("unknown_t")).toBeUndefined();
    });
  });

  // ========================================================================
  // External Declaration Names (Issue #985 macro recovery)
  // ========================================================================

  describe("External Declaration Names", () => {
    it("registers and looks up recovered function-like macro names", () => {
      expect(symbolTable.hasExternalDeclaration("pdMS_TO_TICKS")).toBe(false);
      symbolTable.addExternalDeclarationNames(
        new Set(["pdMS_TO_TICKS", "portTICK_PERIOD_MS"]),
      );
      expect(symbolTable.hasExternalDeclaration("pdMS_TO_TICKS")).toBe(true);
      expect(symbolTable.hasExternalDeclaration("portTICK_PERIOD_MS")).toBe(
        true,
      );
      expect(symbolTable.hasExternalDeclaration("not_recovered")).toBe(false);
    });

    it("accumulates across calls and tolerates an empty set", () => {
      symbolTable.addExternalDeclarationNames(new Set(["A"]));
      symbolTable.addExternalDeclarationNames(new Set());
      symbolTable.addExternalDeclarationNames(new Set(["B"]));
      expect(symbolTable.hasExternalDeclaration("A")).toBe(true);
      expect(symbolTable.hasExternalDeclaration("B")).toBe(true);
    });
  });

  // Typedef struct type tracking (#958) had its own mark and its own copy of
  // the #948 body rule. StructCollector set it under exactly the condition it
  // sets the opaque mark, so it is folded into that mark; the opaque tests
  // above (mark, #948 body resolution, restore from cache) cover it.

  // ========================================================================
  // Struct Tag Aliases and Body Tracking (Issue #958)
  // ========================================================================

  describe("Struct Tag Aliases and Body Tracking", () => {
    it("should register and retrieve struct tag aliases", () => {
      symbolTable.registerStructTagAlias("_widget", "widget_t");
      expect(symbolTable.getStructTagForTypedef("widget_t")).toBe("_widget");
      expect(symbolTable.getStructTagForTypedef("unknown_t")).toBeUndefined();
    });

    it("should track struct tags with bodies", () => {
      symbolTable.markStructTagHasBody("_widget");
      const bodies = symbolTable.getAllStructTagsWithBodies();
      expect(bodies).toContain("_widget");
    });

    it("should restore struct tag aliases from cache", () => {
      symbolTable.restoreStructState(
        cachedRecord("/cached.h", (source) => {
          source.registerStructTagAlias("_foo", "foo_t");
          source.registerStructTagAlias("_bar", "bar_t");
        }),
      );

      expect(symbolTable.getStructTagForTypedef("foo_t")).toBe("_foo");
      expect(symbolTable.getStructTagForTypedef("bar_t")).toBe("_bar");
    });

    it("should restore reverse map (typedefToTag) so isOpaqueType resolves after cache restore", () => {
      symbolTable.restoreStructState(
        cachedRecord("/opaque.h", (opaque) => {
          opaque.registerStructTagAlias("_widget", "widget_t");
          opaque.markOpaqueType("widget_t");
        }),
      );

      // widget_t is opaque (no body for _widget)
      expect(symbolTable.isOpaqueType("widget_t")).toBe(true);

      // Now restore a body — isOpaqueType resolves via typedefToTag, which
      // only works because serializeStructState captures that map too.
      symbolTable.restoreStructState(
        cachedRecord("/body.h", (withBody) =>
          withBody.markStructTagHasBody("_widget"),
        ),
      );

      expect(symbolTable.isOpaqueType("widget_t")).toBe(false);
    });

    it("should restore struct tags with bodies from cache", () => {
      symbolTable.restoreStructState(
        cachedRecord("/cached.h", (source) => {
          source.markStructTagHasBody("_foo");
          source.markStructTagHasBody("_bar");
        }),
      );

      const bodies = symbolTable.getAllStructTagsWithBodies();
      expect(bodies).toContain("_foo");
      expect(bodies).toContain("_bar");
    });

    it("carries pointer typedefs across the cache round trip (#1225)", () => {
      // #1164 recorded `typedef struct opaque_t* handle_t` in structState and
      // nothing captured it, so a warm-cache build forgot that handle_t is a
      // pointer and forward-declared it as an incomplete struct -- a different
      // type, in a header that cannot compile.
      symbolTable.restoreStructState(
        cachedRecord("/cached.h", (source) =>
          source.markPointerTypedef("handle_t"),
        ),
      );

      expect(symbolTable.isPointerTypedef("handle_t")).toBe(true);
    });

    it("carries a struct's layout across the cache round trip (#1975 review)", () => {
      // A warm-cache build that forgot `Un` is a union would sum its fields
      symbolTable.restoreStructState(
        cachedRecord("/un.h", (source) =>
          source.setStructLayout("Un", "union", "/un.h"),
        ),
      );

      expect(symbolTable.getStructLayout("Un")).toBe("union");
      expect(symbolTable.getStructLayout("Cfg")).toBeNull();
    });

    it("gives a header's record its own facts, not a header's declared before it (Devin, #2746)", () => {
      const table = new SymbolTable();
      table.declaring("/gauge.h", () => {
        table.setStructLayout("Gauge", "union", "/gauge.h");
        table.markStructMembersUnlisted("Gauge", "/gauge.h");
        table.registerStructTagAlias("Widget", "Widget");
        table.markStructTagHasBody("Widget");
      });
      table.declaring("/other.h", () => {
        table.markPointerTypedef("other_ref");
      });
      // A fact recorded once every header is declared belongs to no record
      table.markOpaqueType("late_t");

      const other = table.serializeStructState("/other.h");
      expect(other).toEqual({
        ...new SymbolTable().serializeStructState("/other.h"),
        pointerTypedefs: ["other_ref"],
      });
      const gauge = table.serializeStructState("/gauge.h");
      expect(gauge.structTagsWithBodies).toEqual(["Widget"]);
      expect(gauge.structLayoutsByFile).toEqual([
        ["Gauge", [["/gauge.h", "union"]]],
      ]);
      expect(gauge.opaqueTypes).toEqual([]);
      // The table itself holds every one of them
      expect(table.getStructLayout("Gauge")).toBe("union");
      expect(table.isPointerTypedef("other_ref")).toBe(true);
      expect(table.getAllOpaqueTypes()).toEqual(["late_t"]);
    });

    it("gives each header that declares a fact its own copy of it, though another declared it first", () => {
      // NEGATIVE CONTROL for a record that keeps only what a header added:
      // `/b.h` repeats `/a.h`'s forward declaration, so a warm build that
      // reads `/b.h` from the cache after `/a.h` changed still knows it
      const table = new SymbolTable();
      for (const header of ["/a.h", "/b.h"]) {
        table.declaring(header, () => {
          table.registerStructTagAlias("_widget", "widget_t");
          table.markOpaqueType("widget_t");
        });
      }
      const warm = new SymbolTable();
      warm.restoreStructState(table.serializeStructState("/b.h"));
      expect(warm.isOpaqueType("widget_t")).toBe(true);
      expect(warm.getStructTagForTypedef("widget_t")).toBe("_widget");
    });

    it("drops a cached layout it does not know", () => {
      const state = new SymbolTable().serializeStructState("/un.h");

      symbolTable.restoreStructState({
        ...state,
        // A cache written by a build that knew a layout this one does not
        structLayoutsByFile: JSON.parse('[["Un", [["/un.h", "padded"]]]]'),
      });

      expect(symbolTable.getStructLayout("Un")).toBeNull();
    });
  });

  // ========================================================================
  // Clear
  // ========================================================================

  // ========================================================================
  // MISRA C:2012 Rule 5.1 - External Identifier Length (issue #1307)
  // ========================================================================

  describe("detectMISRA51Conflicts", () => {
    const LONG_SCOPE = "TemperatureSensorController";

    // A real catalog row, budget 31: C99's guarantee
    const targetCaps = TargetCatalogFile.targets(NodeFileSystem.instance).get(
      "cortex-m7",
    )!;

    /** A scope member variable, public unless told otherwise. */
    function scopeVariable(
      name: string,
      line: number,
      visibility: TVisibility = "public",
      scopeName = LONG_SCOPE,
    ): IVariableSymbol {
      return {
        ...TestSymbolUtils.base({
          kind: "variable",
          name,
          scopePath: scopeName,
          sourceFile: "sensor.cnx",
          span: TestSourceSpan.at(line),
          visibility,
        }),
        nameSpan: TestSourceSpan.at(line),
        type: TTypeUtils.createPrimitive("u8"),
        isArray: false,
        isConst: false,
        isAtomic: false,
        isVolatile: false,
        overflowBehavior: "clamp",
        overflowBounds: null,
      };
    }

    it("reports the two members that share a truncated prefix", () => {
      const table = new SymbolTable();
      table.addTSymbol(scopeVariable("calibrationOffsetValue", 2));
      table.addTSymbol(scopeVariable("calibrationOffsetLimit", 3));

      const conflicts = table.detectMISRA51Conflicts(targetCaps);

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].severity).toBe("error");
      expect(conflicts[0].definitions).toHaveLength(2);
      expect(conflicts[0].message).toContain("MISRA C:2012 Rule 5.1");
      // The code is a field on the conflict, not text inside the message: the
      // consumer renders `error[<code>]`. Asserting it in the message text is
      // what let #1339's producer and #1342's consumer each apply a code
      // independently.
      expect(conflicts[0].code).toBe("E0204");
      expect(conflicts[0].message).not.toContain("E0204");
      // Position comes from the conflict, not re-derived downstream.
      expect(conflicts[0].line).toBe(2);
      expect(conflicts[0].column).toBe(0);
    });

    it("names the cnx names the author wrote, not the generated ones", () => {
      // #1292: `TemperatureSensorController__calibrationOffsetValue` appears in
      // no source file, so pointing at it does not help anyone rename anything.
      const table = new SymbolTable();
      table.addTSymbol(scopeVariable("calibrationOffsetValue", 2));
      table.addTSymbol(scopeVariable("calibrationOffsetLimit", 3));

      const message = table.detectMISRA51Conflicts(targetCaps)[0].message;

      expect(message).toContain(
        `${LONG_SCOPE}.calibrationOffsetValue (sensor.cnx:2)`,
      );
      expect(message).toContain(
        `${LONG_SCOPE}.calibrationOffsetLimit (sensor.cnx:3)`,
      );
      expect(message).not.toContain(`${LONG_SCOPE}__calibrationOffsetValue`);
    });

    it("groups three colliding members into one diagnostic", () => {
      const table = new SymbolTable();
      table.addTSymbol(scopeVariable("calibrationOffsetValue", 2));
      table.addTSymbol(scopeVariable("calibrationOffsetLimit", 3));
      table.addTSymbol(scopeVariable("calibrationOffsetScale", 4));

      const conflicts = table.detectMISRA51Conflicts(targetCaps);

      expect(conflicts).toHaveLength(1);
      expect(conflicts[0].definitions).toHaveLength(3);
    });

    it("stays silent when the names diverge inside the limit", () => {
      const table = new SymbolTable();
      // "...__re" vs "...__ra" -- they differ at exactly the 31st character.
      table.addTSymbol(scopeVariable("readValue", 2));
      table.addTSymbol(scopeVariable("rawValue", 3));

      expect(table.detectMISRA51Conflicts(targetCaps)).toHaveLength(0);
    });

    it("stays silent for a declaration registered more than once", () => {
      // One file reached along two include paths is one identifier, not two.
      const table = new SymbolTable();
      table.addTSymbol(scopeVariable("calibrationOffsetValue", 2));
      table.addTSymbol(scopeVariable("calibrationOffsetValue", 2));

      expect(table.detectMISRA51Conflicts(targetCaps)).toHaveLength(0);
    });

    it.each([
      { limit: 63, expected: 0, why: "a wider budget separates them" },
      { limit: 31, expected: 1, why: "C99's guarantee does not" },
      { limit: 20, expected: 1, why: "a narrower budget does not either" },
    ])("honours the target's limit of $limit ($why)", ({ limit, expected }) => {
      const table = new SymbolTable();
      table.addTSymbol(scopeVariable("calibrationOffsetValue", 2));
      table.addTSymbol(scopeVariable("calibrationOffsetLimit", 3));

      const conflicts = table.detectMISRA51Conflicts({
        ...targetCaps,
        external_identifier_chars: limit,
      });

      expect(conflicts).toHaveLength(expected);
    });

    it("ignores private members, which are emitted static", () => {
      // ADR-016 emits `private` as `static`. Internal linkage gets 63
      // significant characters under a different rule, not 31 under 5.1.
      const table = new SymbolTable();
      table.addTSymbol(
        scopeVariable("shadowRegisterMirrorAlpha", 2, "private"),
      );
      table.addTSymbol(
        scopeVariable("shadowRegisterMirrorOmega", 3, "private"),
      );

      expect(table.detectMISRA51Conflicts(targetCaps)).toHaveLength(0);
    });

    it("ignores types, which name nothing the linker resolves", () => {
      const table = new SymbolTable();
      const scopePath = LONG_SCOPE;
      for (const [name, line] of [
        ["calibrationProfileAlpha", 2],
        ["calibrationProfileOmega", 3],
      ] as Array<[string, number]>) {
        table.addTSymbol({
          ...TestSymbolUtils.base({
            kind: "enum",
            name,
            scopePath,
            sourceFile: "sensor.cnx",
            span: TestSourceSpan.at(line),
          }),
          members: [],
        } as unknown as IEnumSymbol);
      }

      expect(table.detectMISRA51Conflicts(targetCaps)).toHaveLength(0);
    });

    it("ignores C and C++ header symbols", () => {
      // A header's identifiers are not this transpiler's to rename, and C++
      // names are mangled rather than truncated.
      const table = new SymbolTable();
      const colliding = [
        "TemperatureSensorController__calibrationValue",
        "TemperatureSensorController__calibrationLimit",
      ];

      table.addCSymbol({
        kind: "function",
        name: colliding[0],
        sourceFile: "sensor.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        type: "void",
        parameters: [],
        parameterList: "void",
      } as TCSymbol);
      table.addCppSymbol({
        kind: "function",
        name: colliding[1],
        sourceFile: "sensor.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        returnType: "void",
        returnOverflowBehavior: "clamp",
        parameters: [],
      } as unknown as TCppSymbol);

      expect(table.detectMISRA51Conflicts(targetCaps)).toHaveLength(0);
    });

    it("reports a global colliding with a scope member", () => {
      const table = new SymbolTable();
      table.addTSymbol(scopeVariable("calibrationOffsetValue", 2));
      table.addTSymbol({
        ...TestSymbolUtils.base({
          kind: "variable",
          name: "TemperatureSensorController__calibrationOffsetLimit",
          sourceFile: "sensor.cnx",
          span: TestSourceSpan.at(9),
        }),
        type: TTypeUtils.createPrimitive("u8"),
        isArray: false,
        isConst: false,
        isAtomic: false,
        isVolatile: false,
        overflowBehavior: "clamp",
      } as IVariableSymbol);

      expect(table.detectMISRA51Conflicts(targetCaps)).toHaveLength(1);
    });
  });

  // #1610: a C typedef's null-pointer fact, followed through typedef chains
  describe("isCPointerTypedef", () => {
    const typedefs = (
      entries: ReadonlyArray<[string, string]>,
    ): SymbolTable => {
      const table = new SymbolTable();
      for (const [name, type] of entries) {
        table.addCSymbol({
          name,
          kind: "type",
          sourceLanguage: ESourceLanguage.C,
          sourceFile: "types.h",
          span: TestSourceSpan.at(1),
          visibility: "public",
          type,
        });
      }
      return table;
    };

    it("is true for a typedef spelling `*` or `(*)`", () => {
      const table = typedefs([
        ["vhandle_t", "void *"],
        ["isr_t", "void (*)(void)"],
      ]);
      expect(table.isCPointerTypedef("vhandle_t")).toBe(true);
      expect(table.isCPointerTypedef("isr_t")).toBe(true);
    });

    it("follows a typedef of a pointer typedef, through qualifiers", () => {
      const table = typedefs([
        ["vhandle_t", "void *"],
        ["vh2_t", "vhandle_t"],
        ["vh3_t", "const vh2_t"],
      ]);
      expect(table.isCPointerTypedef("vh2_t")).toBe(true);
      expect(table.isCPointerTypedef("vh3_t")).toBe(true);
    });

    it("is false for a non-pointer chain, an unknown name and a cycle", () => {
      const table = typedefs([
        ["u32_t", "unsigned int"],
        ["count_t", "u32_t"],
        ["loop_a", "loop_b"],
        ["loop_b", "loop_a"],
      ]);
      expect(table.isCPointerTypedef("count_t")).toBe(false);
      expect(table.isCPointerTypedef("nope_t")).toBe(false);
      expect(table.isCPointerTypedef("loop_a")).toBe(false);
    });

    it("is false for an array of pointers", () => {
      const table = new SymbolTable();
      table.addCSymbol({
        name: "names_t",
        kind: "type",
        sourceLanguage: ESourceLanguage.C,
        sourceFile: "types.h",
        span: TestSourceSpan.at(2),
        visibility: "public",
        type: "char *",
        arrayDimensions: [4],
      });
      expect(table.isCPointerTypedef("names_t")).toBe(false);
    });
  });
  describe("settleArrayDimensions (#2510)", () => {
    const variable = (
      name: string,
      dims: ReadonlyArray<number | string>,
    ): TCSymbol => ({
      kind: "variable",
      name,
      sourceFile: "cfg.h",
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      type: "uint8_t",
      arrayDimensions: dims,
    });

    it("settles a dimension it can read, and keeps one it cannot", () => {
      symbolTable.addCSymbol(variable("table", ["SENSOR_COUNT"]));
      symbolTable.addCSymbol(variable("odd", ["UNREAD"]));
      symbolTable.addCSymbol(variable("fixed", [4]));
      symbolTable.addCppSymbol({
        kind: "variable",
        name: "pins",
        unqualifiedName: "pins",
        sourceFile: "pins.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        type: "uint8_t",
        arrayDimensions: ["SENSOR_COUNT"],
      });
      const asked: string[] = [];
      symbolTable.settleArrayDimensions((text, header) => {
        asked.push(`${header}:${text}`);
        return text === "SENSOR_COUNT"
          ? 3
          : { why: `it reads ${text}`, help: "" };
      });

      const dims = (name: string) => {
        const symbol = symbolTable.getCSymbol(name);
        return symbol?.kind === "variable" ? symbol.arrayDimensions : undefined;
      };
      expect(dims("table")).toEqual([3]);
      expect(dims("odd")).toEqual(["UNREAD"]);
      // the why a dimension stayed text is kept for its uses' E0909
      expect(
        symbolTable
          .getUnreadDimensions()
          .get(SymbolTable.dimensionKey("cfg.h", "UNREAD"))?.why,
      ).toBe("it reads UNREAD");
      expect(
        symbolTable
          .getUnreadDimensions()
          .has(SymbolTable.dimensionKey("cfg.h", "SENSOR_COUNT")),
      ).toBe(false);
      expect(dims("fixed")).toEqual([4]);
      const pins = symbolTable.getCppSymbol("pins");
      expect(pins?.kind === "variable" && pins.arrayDimensions).toEqual([3]);
      // one settled symbol, whichever index is asked
      expect(symbolTable.getCppSymbolsByFile("pins.hpp")[0]).toBe(pins);
      expect(symbolTable.getCppMembers(undefined, "pins")[0]).toBe(pins);
      expect(symbolTable.getCSymbolsByFile("cfg.h")[0]).toBe(
        symbolTable.getCSymbol("table"),
      );
      // the fixed dimension is never asked about
      expect(asked).not.toContain("cfg.h:4");
      expect(asked).toContain("pins.hpp:SENSOR_COUNT");
    });

    it("scopeStructEnumerators drops only the enum constants a struct declares (#2510 review)", () => {
      const member = (name: string, inStruct?: string) => ({
        kind: "enum_member" as const,
        name,
        sourceFile: "packet.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C as const,
        visibility: "public" as const,
        parent: null,
        ...(inStruct !== undefined && { inStruct }),
      });
      symbolTable.addCSymbol(member("N", "Packet"));
      symbolTable.addCSymbol(member("TOP"));
      symbolTable.scopeStructEnumerators(true);
      expect(symbolTable.getCSymbol("N")).toBeUndefined();
      expect(symbolTable.getCSymbol("TOP")?.kind).toBe("enum_member");
      expect(
        symbolTable.getCSymbolsByFile("packet.h").map((s) => s.name),
      ).toEqual(["TOP"]);
      expect(symbolTable.getStructScopedNames("Packet", "packet.h")).toEqual([
        "N",
      ]);
      // a same-named struct in another header scopes none of them
      expect(symbolTable.getStructScopedNames("Packet", "other.h")).toEqual([]);
      expect(symbolTable.getStructScopedNames("Other", "packet.h")).toEqual([]);
    });

    it("scopeStructEnumerators keeps a C struct's constants at file scope in a C run, and always scopes a C++ class's (#2510 review)", () => {
      symbolTable.addCSymbol({
        kind: "enum_member",
        name: "N",
        sourceFile: "packet.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        parent: "",
        inStruct: "Packet",
      });
      const cpp = (name: string, inStruct?: string): TCppSymbol => ({
        kind: "enum_member",
        name: inStruct === undefined ? name : `${inStruct}::${name}`,
        unqualifiedName: name,
        sourceFile: "packet.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        ...(inStruct !== undefined && { inStruct }),
      });
      symbolTable.addCppSymbol(cpp("M", "Frame"));
      symbolTable.addCppSymbol(cpp("TOP"));
      symbolTable.scopeStructEnumerators(false);
      expect(symbolTable.getCSymbol("N")?.kind).toBe("enum_member");
      expect(symbolTable.getCppSymbol("Frame::M")).toBeUndefined();
      expect(symbolTable.getCppMembers(undefined, "M")).toEqual([]);
      expect(
        symbolTable.getCppSymbolsByFile("packet.hpp").map((s) => s.name),
      ).toEqual(["TOP"]);
      expect(symbolTable.getStructScopedNames("Frame", "packet.hpp")).toEqual([
        "M",
      ]);
      expect(symbolTable.getStructScopedNames("Packet", "packet.h")).toEqual(
        [],
      );
    });

    it("scopeStructEnumerators gives a derived class its bases' constants, and a base it cannot see none (#2510 review)", () => {
      const cls = (
        name: string,
        bases?: string[],
        parent?: string,
      ): TCppSymbol => ({
        kind: "class",
        hasAggregateShape: false,
        name: parent === undefined ? name : `${parent}::${name}`,
        unqualifiedName: name,
        sourceFile: "based.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        ...(parent !== undefined && { parent }),
        ...(bases !== undefined && { bases }),
      });
      symbolTable.addCppSymbol({
        kind: "enum_member",
        name: "cfg::Limits::N",
        unqualifiedName: "N",
        sourceFile: "based.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        inStruct: "cfg::Limits",
      });
      symbolTable.addCppSymbol(cls("Limits", undefined, "cfg"));
      symbolTable.addCppSymbol(cls("Mid", ["Limits"], "cfg"));
      symbolTable.addCppSymbol(cls("Packet", ["::cfg::Mid"]));
      symbolTable.addCppSymbol(cls("Plain"));
      symbolTable.addCppSymbol(cls("Clear", ["Plain"]));
      symbolTable.addCppSymbol(cls("Templated", ["TLimits<3>"]));
      symbolTable.addCppSymbol(cls("Loop", ["Loop"]));
      // cfg::Plain may be another unit's: ::Plain's M still counts
      symbolTable.addCppSymbol(cls("Plain", undefined, "cfg"));
      symbolTable.addCppSymbol(cls("Near", ["Plain"], "cfg"));
      symbolTable.addCppSymbol({
        kind: "enum_member",
        name: "Plain::M",
        unqualifiedName: "M",
        sourceFile: "based.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        inStruct: "Plain",
      });
      // a diamond 30 deep reaches N along 2^30 paths, and holds it once
      for (let depth = 0; depth < 30; depth++) {
        const below = depth === 0 ? "cfg::Mid" : `L${depth - 1}`;
        symbolTable.addCppSymbol(cls(`A${depth}`, [below]));
        symbolTable.addCppSymbol(cls(`B${depth}`, [below]));
        symbolTable.addCppSymbol(cls(`L${depth}`, [`A${depth}`, `B${depth}`]));
      }
      symbolTable.scopeStructEnumerators(true);
      const scoped = (name: string) =>
        symbolTable.getStructScopedNames(name, "based.hpp");
      // Mid finds Limits in its own namespace; Packet reads it through Mid
      expect(scoped("cfg::Mid")).toEqual(["N"]);
      expect(scoped("Packet")).toEqual(["N"]);
      expect(scoped("Clear")).toEqual(["M"]);
      expect(scoped("Templated")).toBeNull();
      expect(scoped("Loop")).toBeNull();
      expect(scoped("cfg::Near")).toEqual(["M"]);
      expect(scoped("L29")).toEqual(["N"]);
      expect(symbolTable.getStructScopedNames("Packet", "other.hpp")).toEqual(
        [],
      );
    });

    it("settles a header struct's field by its header, and each header's own fields by that header", () => {
      symbolTable.addCSymbol({
        kind: "struct",
        name: "Bank",
        sourceFile: "bank.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        isUnion: false,
      });
      symbolTable.addCSymbol({
        kind: "struct",
        name: "Bank",
        sourceFile: "wide-bank.h",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.C,
        visibility: "public",
        isUnion: false,
      });
      const field = (struct: string, name: string, header: string) =>
        symbolTable.addStructField(
          struct,
          name,
          "uint8_t",
          ["SENSOR_COUNT"],
          undefined,
          header,
        );
      field("Bank", "data", "bank.h");
      symbolTable.addStructField(
        "Bank",
        "flags",
        "uint8_t",
        undefined,
        undefined,
        "bank.h",
      );
      field("Bank", "data", "wide-bank.h");
      field("Loose", "data", "loose.h");
      const headers: string[] = [];
      symbolTable.settleArrayDimensions((_text, header) => {
        headers.push(header);
        return header === "wide-bank.h" ? 8 : 3;
      });

      expect(
        symbolTable.getStructFields("Bank")?.get("data")?.arrayDimensions,
      ).toEqual([3]);
      expect(
        symbolTable.getStructFields("Loose")?.get("data")?.arrayDimensions,
      ).toEqual(["SENSOR_COUNT"]);
      // #2474: each header's own fields, by that header's macros
      const declaredIn = (header: string) =>
        symbolTable.getStructFieldsDeclaredIn("Bank", header)?.get("data")
          ?.arrayDimensions;
      expect(declaredIn("bank.h")).toEqual([3]);
      expect(declaredIn("wide-bank.h")).toEqual([8]);
      expect(
        symbolTable.getStructFieldsDeclaredIn("Loose", "loose.h")?.get("data")
          ?.arrayDimensions,
      ).toEqual([3]);
    });
  });
});
