/**
 * #1668 (R4): a C or C++ spelling's category and width, under every data
 * model the catalog has, and under none. Widths come from the real catalog
 * rows, not hand-typed numbers.
 */
import { describe, it, expect } from "vitest";
import SymbolTable from "../../../../cnx/PARSE/3-Declare/SymbolTable";
import ForeignTypeFacts from "../../../../cnx/utils/ForeignTypeFacts";
import ESourceLanguage from "../../../../cnx/utils/types/ESourceLanguage";
import TargetCatalogFile from "../../../TargetCatalogFile";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

const lookup = new SymbolTable();
const models = {
  host: TargetCatalogFile.targets(NodeFileSystem.instance).get("host")!,
  cortex: TargetCatalogFile.targets(NodeFileSystem.instance).get("cortex-m7")!,
  avr: TargetCatalogFile.targets(NodeFileSystem.instance).get("atmega328p")!,
  none: null,
};

/** [spelling, category, width per model: host, cortex, avr, none] */
const ROWS: Array<
  [string, string, number | null, number | null, number | null, number | null]
> = [
  ["int8_t", "signed", 8, 8, 8, 8],
  ["uint16_t", "unsigned", 16, 16, 16, 16],
  ["int_least32_t", "signed", 32, 32, 32, 32],
  ["uint64_t", "unsigned", 64, 64, 64, 64],
  ["int_fast16_t", "signed", null, null, null, null],
  ["uintmax_t", "unsigned", null, null, null, null],
  ["size_t", "unsigned", 64, 32, 16, null],
  ["ptrdiff_t", "signed", 64, 32, 16, null],
  ["uintptr_t", "unsigned", 64, 32, 16, null],
  ["signed char", "signed", 8, 8, 8, 8],
  ["unsigned char", "unsigned", 8, 8, 8, 8],
  ["char", "character", 8, 8, 8, 8],
  ["short", "signed", 16, 16, 16, null],
  ["unsigned short int", "unsigned", 16, 16, 16, null],
  ["int", "signed", 32, 32, 16, null],
  ["signed", "signed", 32, 32, 16, null],
  ["unsigned", "unsigned", 32, 32, 16, null],
  ["long", "signed", 64, 32, 32, null],
  ["unsigned long", "unsigned", 64, 32, 32, null],
  ["long long", "signed", 64, 64, 64, null],
  ["unsigned long long int", "unsigned", 64, 64, 64, null],
  ["_Bool", "boolean", null, null, null, null],
  ["bool", "boolean", null, null, null, null],
  ["const volatile uint8_t", "unsigned", 8, 8, 8, 8],
  ["std::int32_t", "signed", 32, 32, 32, 32],
];

describe("ForeignTypeFacts.operandType (R4)", () => {
  for (const [spelling, category, ...widths] of ROWS) {
    it.each(Object.keys(models).map((model, i) => [model, widths[i]]))(
      `types ${spelling} under %s`,
      (model, width) => {
        const t = ForeignTypeFacts.operandType(
          spelling,
          lookup,
          models[model as keyof typeof models],
        );
        expect(t?.category).toBe(category);
        expect(t?.bitWidth).toBe(width);
      },
    );
  }

  it.each([
    ["float", "host", "f32"],
    ["double", "host", "f64"],
    ["double", "avr", "f32"],
    ["long double", "cortex", "f64"],
    ["long double", "host", null],
  ])("types %s under %s as %s", (spelling, model, typeName) => {
    const t = ForeignTypeFacts.operandType(
      spelling,
      lookup,
      models[model as keyof typeof models],
    );
    expect(t).toMatchObject({ category: "floating", typeName });
  });

  it.each(["uint8_t *", "wchar_t", "char16_t", "__int128", "unknown_t"])(
    "leaves %s untyped",
    (spelling) => {
      expect(
        ForeignTypeFacts.operandType(spelling, lookup, models.host),
      ).toBeNull();
    },
  );
});
// ADR-029: the cnx number a C type is, which two C spellings of one width and
// sign share
describe("ForeignTypeFacts.numberTypeName", () => {
  it.each([
    ["unsigned long", "cortex", "u32"],
    ["unsigned int", "cortex", "u32"],
    ["uint32_t", "cortex", "u32"],
    ["unsigned long", "host", "u64"],
    ["unsigned int", "avr", "u16"],
    ["long long", "avr", "i64"],
    ["const volatile int", "host", "i32"],
    ["double", "avr", "f32"],
    ["float", "host", "f32"],
  ])("names %s under %s as %s", (spelling, model, typeName) => {
    expect(
      ForeignTypeFacts.numberTypeName(
        spelling,
        lookup,
        models[model as keyof typeof models],
      ),
    ).toBe(typeName);
  });

  it.each([
    ["a character", "char", "host"],
    ["a boolean", "_Bool", "host"],
    ["a pointer", "uint8_t *", "host"],
    ["a type the run does not read", "unknown_t", "host"],
    ["a number with no data model to size it", "unsigned long", "none"],
    ["a floating type cnx names no type for", "long double", "host"],
  ])("names no number for %s", (_case, spelling, model) => {
    expect(
      ForeignTypeFacts.numberTypeName(
        spelling,
        lookup,
        models[model as keyof typeof models],
      ),
    ).toBeNull();
  });

  it("names no number for a typedef of an array of them", () => {
    const table = new SymbolTable();
    table.addCSymbol({
      name: "quad_t",
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "quad.h",
      span: { line: 1, column: 0, endLine: 1, endColumn: 1 },
      visibility: "public",
      type: "uint8_t",
      arrayDimensions: [4],
    });

    expect(
      ForeignTypeFacts.numberTypeName("quad_t", table, models.host),
    ).toBeNull();
    // NEGATIVE CONTROL -- its element is one
    expect(ForeignTypeFacts.numberTypeName("uint8_t", table, models.host)).toBe(
      "u8",
    );
  });
});

// #1760 review: a volatile header value's read is a side effect, whether the
// qualifier is in the value's own spelling or a typedef it names
describe("ForeignTypeFacts.operandType: volatile", () => {
  const table = new SymbolTable();
  table.addCSymbol({
    sourceFile: "registers.h",
    span: { line: 1, column: 0, endLine: 1, endColumn: 1 },
    sourceLanguage: ESourceLanguage.C,
    visibility: "public",
    kind: "type",
    name: "volatile_float_t",
    type: "volatile float",
  });

  it.each([
    ["a volatile spelling", "volatile float", true],
    ["a typedef of a volatile type", "volatile_float_t", true],
    ["a plain spelling", "float", false],
  ])("gives %s a side effect: %s", (_why, spelling, expected) => {
    expect(
      ForeignTypeFacts.operandType(spelling, table, null)?.hasSideEffect,
    ).toBe(expected);
  });
});

// #1609: a typedef can name a struct a header writes with no name, which its
// text names. A member's `volatile` or `*` is not the value's.
describe("ForeignTypeFacts.operandType: a typedef of a struct with no name", () => {
  const POINT = "struct { volatile int sr; const char *name; }";
  const table = new SymbolTable();
  const typedef = (name: string, type: string, arrayDimensions?: number[]) =>
    table.addCSymbol({
      sourceFile: "points.h",
      span: { line: 1, column: 0, endLine: 1, endColumn: 1 },
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      kind: "type",
      name,
      type,
      arrayDimensions,
    });
  typedef("Points", POINT, [3]);
  typedef("Grid", "Points", [2]);
  typedef("VolatilePoints", `volatile ${POINT}`, [3]);
  typedef("PointRef", `${POINT}*`);
  table.registerCStructFields(
    POINT,
    new Map([["sr", { name: "sr", type: "volatile int" }]]),
    "points.h",
  );

  it.each([
    ["Points", [3], false],
    ["Grid", [2, 3], false],
    ["VolatilePoints", [3], true],
  ])("reads %s as an array of the struct", (name, dimensions, isVolatile) => {
    expect(ForeignTypeFacts.operandType(name, table, null)).toMatchObject({
      structTypeName: POINT,
      dimensions,
      volatileAccess: isVolatile,
    });
  });

  it("leaves a pointer to it untyped", () => {
    expect(ForeignTypeFacts.operandType("PointRef", table, null)).toBeNull();
  });
});
