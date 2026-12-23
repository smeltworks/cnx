/**
 * Unit tests for ForeignTypeFacts -- what cnx may read of a C or C++
 * header symbol's type (#978, #1668).
 */
import { describe, it, expect, beforeEach } from "vitest";
import SymbolTable from "../../../../cnx/PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../cnx/types/__testUtils__/testSourceSpan";
import ForeignTypeFacts from "../../../../cnx/utils/ForeignTypeFacts";
import type IHeaderFieldReading from "../../../../cnx/types/IHeaderFieldReading";
import type IOperandType from "../../../../cnx/types/IOperandType";
import HeaderReading from "../../../../cnx/utils/HeaderReading";
import HeaderTypeReadings from "../../../../cnx/PARSE/4-Resolve/HeaderTypeReadings";
import TargetCatalogFile from "../../../TargetCatalogFile";
import NodeFileSystem from "../../../../cnx/PARSE/1-Discover/NodeFileSystem";

const C_HEADER = {
  sourceFile: "api.h",
  span: TestSourceSpan.at(1),
  sourceLanguage: ESourceLanguage.C,
  visibility: "public",
} as const;

let symbolTable: SymbolTable;

function cVariable(name: string, type: string, isArray = false): void {
  symbolTable.addCSymbol({
    ...C_HEADER,
    kind: "variable",
    name,
    type,
    isArray,
  });
}

describe("ForeignTypeFacts", () => {
  beforeEach(() => {
    symbolTable = new SymbolTable();
    symbolTable.addCSymbol({
      ...C_HEADER,
      kind: "type",
      name: "float32_t",
      type: "float",
    });
    symbolTable.addCSymbol({
      ...C_HEADER,
      kind: "type",
      name: "scale_t",
      type: "float32_t",
    });
    symbolTable.addStructField(
      "ApiSample",
      "v",
      "float",
      undefined,
      undefined,
      "test.h",
    );
    symbolTable.addStructField(
      "ApiSample",
      "count",
      "uint32_t",
      undefined,
      undefined,
      "test.h",
    );
    symbolTable.addStructField(
      "ApiSample",
      "samples",
      "float",
      [4],
      undefined,
      "test.h",
    );
  });

  // #1760 review: the spelling a write casts back to, where the typer has no
  // cnx name for the type
  describe("operandType's cType", () => {
    it.each([
      ["an integer of unfixed width", "int_fast16_t", "int_fast16_t", null],
      ["a typedef of a float, at its element", "scale_t", "float", "f32"],
      // A fixed width is said by `typeName` the same way on every target
      ["a fixed-width integer", "uint32_t", null, "u32"],
      ["a target-sized integer, with no target", "size_t", "size_t", null],
    ])("spells %s", (_label, type, cType, typeName) => {
      expect(
        ForeignTypeFacts.operandType(type as string, symbolTable, null),
      ).toMatchObject({ cType, typeName });
    });
  });

  describe("variableType", () => {
    it.each([
      ["a float", "float", false, "f32"],
      ["a double", "double", false, "f64"],
      ["a const float", "const float", false, "f32"],
      ["a typedef of float", "float32_t", false, "f32"],
      ["a typedef of a typedef of float", "scale_t", false, "f32"],
      ["a struct global", "ApiSample", false, "ApiSample"],
      ["a struct array", "ApiSample", true, "ApiSample"],
      ["an integer", "uint32_t", false, null],
      ["a float array", "float", true, null],
      ["a float pointer", "float*", false, null],
    ])("types %s as %s", (_label, type, isArray, expected) => {
      cVariable("probe", type as string, isArray as boolean);
      expect(ForeignTypeFacts.variableType(symbolTable, "probe", null)).toBe(
        expected,
      );
    });

    it("types a C++ header variable when no C symbol has the name", () => {
      symbolTable.addCppSymbol({
        sourceFile: "api.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        kind: "variable",
        name: "cppScale",
        unqualifiedName: "cppScale",
        type: "float",
      });
      expect(ForeignTypeFacts.variableType(symbolTable, "cppScale", null)).toBe(
        "f32",
      );
    });

    // #1760 review: one answer for a header value's floating type, the typer's
    it("types a double by the target's data model", () => {
      cVariable("probe", "double");
      const avr = TargetCatalogFile.targets(NodeFileSystem.instance).get(
        "atmega328p",
      )!;
      expect(ForeignTypeFacts.variableType(symbolTable, "probe", avr)).toBe(
        "f32",
      );
    });

    it("answers null for a name no header declares", () => {
      expect(
        ForeignTypeFacts.variableType(symbolTable, "nowhere", null),
      ).toBeNull();
    });
  });

  describe("variableTypeInfo", () => {
    it("types a C header's floating global", () => {
      cVariable("probe", "float");
      expect(
        ForeignTypeFacts.variableTypeInfo(symbolTable, "probe", null),
      ).toMatchObject({ baseType: "f32", isArray: false, isPointer: false });
    });

    // #1760 review: the reader this replaced asked C alone
    it("types a C++ header's variable too", () => {
      symbolTable.addCppSymbol({
        sourceFile: "api.hpp",
        span: TestSourceSpan.at(1),
        sourceLanguage: ESourceLanguage.Cpp,
        visibility: "public",
        kind: "variable",
        name: "cppLevel",
        unqualifiedName: "cppLevel",
        type: "double",
      });
      expect(
        ForeignTypeFacts.variableTypeInfo(symbolTable, "cppLevel", null),
      ).toMatchObject({ baseType: "f64" });
    });

    it("gives an integer global no type info", () => {
      cVariable("probe", "uint32_t");
      expect(
        ForeignTypeFacts.variableTypeInfo(symbolTable, "probe", null),
      ).toBeUndefined();
    });
  });

  describe("structBits (#1975)", () => {
    beforeEach(() => {
      symbolTable.addStructField(
        "Cfg",
        "a",
        "uint32_t",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Cfg",
        "b",
        "uint8_t",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Outer",
        "inner",
        "Cfg",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Outer",
        "arr",
        "uint16_t",
        [3],
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Odd",
        "i",
        "int32_t",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Odd",
        "p",
        "char*",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Holder",
        "odd",
        "Odd",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Un",
        "a",
        "uint32_t",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Un",
        "b",
        "uint8_t",
        [2],
        undefined,
        "test.h",
      );
      symbolTable.setStructLayout("Un", "union", "test.h");
      symbolTable.addStructField(
        "BF",
        "a",
        "uint32_t",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.setStructLayout("BF", "bit-packed", "test.h");
      symbolTable.addStructField(
        "Loop",
        "inner",
        "Loop",
        undefined,
        undefined,
        "test.h",
      );
      symbolTable.addStructField(
        "Loop",
        "z",
        "uint8_t",
        undefined,
        undefined,
        "test.h",
      );
    });

    it("counts a header struct's fields as element_count (#1975 review)", () => {
      expect(ForeignTypeFacts.fieldCount("Cfg", symbolTable)).toBe(2);
      expect(ForeignTypeFacts.fieldCount("Un", symbolTable)).toBeNull();
      expect(ForeignTypeFacts.fieldCount("Nope", symbolTable)).toBeNull();
    });

    it("sums the fields' sizes, without C padding", () => {
      expect(ForeignTypeFacts.structBits("Cfg", symbolTable, null)).toBe(40);
    });

    it("measures a nested header struct and an array field", () => {
      expect(ForeignTypeFacts.structBits("Outer", symbolTable, null)).toBe(
        40 + 48,
      );
    });

    it("has no size for a pointer field, or a struct holding one", () => {
      expect(ForeignTypeFacts.structBits("Odd", symbolTable, null)).toBeNull();
      expect(
        ForeignTypeFacts.structBits("Holder", symbolTable, null),
      ).toBeNull();
    });

    // #1975 review: `Un` was summed to 48 bits, where C stores 32
    it("has no size for a union or a struct C packs bit-fields into", () => {
      expect(ForeignTypeFacts.structBits("Un", symbolTable, null)).toBeNull();
      expect(ForeignTypeFacts.structBits("BF", symbolTable, null)).toBeNull();
    });

    // #1975 review (owner ruling): a bit-field is its declared width, as a
    // cnx bitmap field is -- it was its storage type's 32
    it("types a bit-field by its declared width", () => {
      symbolTable.addStructField(
        "Bits",
        "a",
        "uint32_t",
        undefined,
        3,
        "test.h",
      );
      symbolTable.addStructField(
        "Bits",
        "m",
        "uint32_t",
        undefined,
        "W",
        "test.h",
      );
      /** A field as a reading of its struct gives it (#2531) */
      const fieldOf = (struct: string, member: string) => {
        const found = HeaderReading.fieldIn(
          ForeignTypeFacts.reading(struct, symbolTable, null),
          member,
        );
        return found === undefined ? null : ForeignTypeFacts.readField(found);
      };
      expect(fieldOf("Bits", "a")?.bitWidth).toBe(3);
      // #2494: a width 1.4 could not read leaves the field with no range
      const unread = fieldOf("Bits", "m");
      expect(unread?.bitWidth).toBeNull();
      expect(unread?.bitWidthUnread).toBe(true);
      expect(fieldOf("Bits", "a")?.bitWidthUnread).toBe(false);
      // NEGATIVE CONTROL: a field that is no bit-field keeps its type's width
      expect(fieldOf("Cfg", "a")?.bitWidth).toBe(32);
    });

    // #1975 review: `struct bar { bar inner; }` overflowed the stack
    it("has no size for a struct that holds itself", () => {
      expect(ForeignTypeFacts.structBits("Loop", symbolTable, null)).toBeNull();
    });

    it("has no size for a struct it was not given", () => {
      expect(
        ForeignTypeFacts.structBits("Missing", symbolTable, null),
      ).toBeNull();
    });
  });
});

// #2531: 1.4 records how the declaring file reads a header's type; every
// reader types the record as `operandType` types the name in those headers
describe("ForeignTypeFacts.reading (#2531)", () => {
  const table = new SymbolTable();
  for (const [name, type] of [
    ["depth_base_t", "uint8_t"],
    ["Depth", "depth_base_t"],
    ["count_t", "size_t"],
    ["volatile_level_t", "volatile uint32_t"],
    ["ratio_t", "float"],
    ["Handle", "const uint8_t *"],
    ["Nothing", "void"],
    ["HandlerAlias", "Handler"],
    ["HandlerPointer", "uint8_t (*)(int)"],
    // A spelling that ends in `)` and names no function type
    ["IntLike", "__typeof__(1)"],
    // What a macro names: `#define VENDOR_INT unsigned short`
    ["VendorCount", "VENDOR_INT"],
  ]) {
    table.addCSymbol({ ...C_HEADER, kind: "type", name, type });
  }
  // A function type, as 1.2 reads it from the declarator and 1.3 records it
  // (Devin, #2746); `Notify`'s parameter is a pointer, as most C callbacks' is
  for (const [name, type] of [
    ["Handler", "uint8_t (int)"],
    ["Notify", "void (void *)"],
  ]) {
    table.addCSymbol({
      ...C_HEADER,
      kind: "type",
      name,
      type,
      isFunctionType: true,
    });
  }
  table.addStructField("Pair", "a", "uint8_t", undefined, undefined, "api.h");
  table.addStructField("Pair", "b", "uint8_t", undefined, undefined, "api.h");
  const targets = {
    host: TargetCatalogFile.targets(NodeFileSystem.instance).get("host")!,
    avr: TargetCatalogFile.targets(NodeFileSystem.instance).get("atmega328p")!,
    none: null,
  };

  it.each(
    ["Depth", "count_t", "volatile_level_t", "ratio_t", "Handle"].flatMap(
      (name) => Object.keys(targets).map((target) => [name, target]),
    ),
  )(
    "types %s under %s from its reading as operandType does",
    (name, target) => {
      const model = targets[target as keyof typeof targets];
      const reading = ForeignTypeFacts.reading(name, table, model);

      for (const dimensions of [[], [4]]) {
        const typed = ForeignTypeFacts.operandType(
          name,
          table,
          model,
          dimensions,
        );
        // The same value, carrying the reading for a member step to read
        expect(ForeignTypeFacts.readOperand(reading, dimensions)).toEqual(
          typed === null ? null : { ...typed, header: reading },
        );
      }
    },
  );

  it("records a typedef chain's element and width at its end", () => {
    expect(ForeignTypeFacts.reading("Depth", table, null)).toMatchObject({
      element: { typeName: "u8", category: "unsigned", bitWidth: 8 },
      bits: 8,
      fieldCount: null,
    });
  });

  it("records a pointer typedef with no element and no width", () => {
    const reading = ForeignTypeFacts.reading("Handle", table, targets.host);

    expect(reading.element).toBeNull();
    expect(reading.bits).toBeNull();
    expect(ForeignTypeFacts.readOperand(reading, [])).toBeNull();
  });

  it.each([
    ["Nothing", "void"],
    ["Handler", "function"],
    ["HandlerAlias", "function"],
    ["HandlerPointer", null],
    ["Notify", "function"],
    ["IntLike", null],
    ["Handle", null],
    ["Depth", null],
  ])("records whether %s names a type no value has", (name, noValue) => {
    const reading = ForeignTypeFacts.reading(name, table, null);

    expect(reading.noValue).toBe(noValue);
    if (noValue !== null) {
      expect(ForeignTypeFacts.readOperand(reading, [])).toBeNull();
    }
  });

  it("records a header struct's field count", () => {
    expect(ForeignTypeFacts.reading("Pair", table, null).fieldCount).toBe(2);
  });

  // #1498 review: a C pointer is told apart from a type cnx reads nothing of
  it.each([
    ["Handle", true],
    ["HandlerPointer", true],
    ["Depth", false],
    ["IntLike", false],
    ["VendorCount", false],
  ])("records whether %s names a C pointer", (name, pointer) => {
    expect(ForeignTypeFacts.reading(name, table, null).pointer).toBe(pointer);
  });

  it.each([
    ["a pointer typedef", "Handle", true],
    ["a pointer", "uint8_t *", true],
    ["a pointer to an anonymous struct", "struct { uint8_t a; } *", true],
    ["what a macro names", "VendorCount", undefined],
    ["a type cnx reads nothing of", "IntLike", undefined],
    ["a number", "Depth", undefined],
  ])("marks whether an array of %s holds C pointers", (_shape, name, held) => {
    const typed = ForeignTypeFacts.operandType(name, table, null, [4]);

    expect(typed?.dimensions).toEqual([4]);
    expect(typed?.cPointer).toBe(held);
  });
});

describe("ForeignTypeFacts, a header struct's recorded fields (#2531)", () => {
  // api.h, which the declaring file reads, and other.h, which the reading
  // file reads, declare Pack and Inner differently
  const table = new SymbolTable();
  const field = (
    struct: string,
    name: string,
    type: string,
    header: string,
    bitWidth?: number,
  ): void => {
    table.addStructField(struct, name, type, undefined, bitWidth, header);
  };
  field("Inner", "low", "uint8_t", "api.h");
  field("Inner", "low", "uint32_t", "other.h");
  field("Pack", "level", "uint32_t", "api.h");
  field("Pack", "flags", "uint32_t", "api.h", 12);
  field("Pack", "inner", "Inner", "api.h");
  field("Pack", "reader", "uint32_t (*)(void)", "api.h");
  field("Pack", "level", "uint8_t", "other.h");
  field("Pack", "high", "uint8_t", "other.h");
  table.addCSymbol({
    ...C_HEADER,
    kind: "type",
    name: "Tally",
    type: "uint16_t",
  });
  table.addCSymbol({
    ...C_HEADER,
    kind: "type",
    name: "samples_t",
    type: "uint16_t",
    arrayDimensions: [3],
  });
  table.addCSymbol({
    ...C_HEADER,
    kind: "type",
    name: "inners_t",
    type: "Inner",
    arrayDimensions: [2],
  });
  const declaring = table.seenFrom(new Set(["api.h"]));
  const reading = table.seenFrom(new Set(["other.h"]));
  // The reading file's own reader, as 1.4 builds it for that file
  const readOwn = HeaderTypeReadings.readerFor(reading, () => false, null);
  const pack = ForeignTypeFacts.reading("Pack", declaring, null);
  const fieldNamed = (name: string): IHeaderFieldReading => {
    const found = pack.fields?.find((each) => each.name === name);
    if (found === undefined) throw new Error(`no recorded field ${name}`);
    return found;
  };
  /** A field of the struct `t` is, as `HeaderReading` reads `t`'s type */
  const fieldOf = (
    t: IOperandType | null,
    structName: string,
    member: string,
  ): IHeaderFieldReading | undefined =>
    HeaderReading.fieldIn(HeaderReading.of(t, structName, readOwn), member);

  it("records each field as the declaring file's headers declare it", () => {
    expect(pack.namesStruct).toBe(true);
    expect(pack.fields?.map((each) => each.name)).toEqual([
      "level",
      "flags",
      "inner",
      "reader",
    ]);
    expect(ForeignTypeFacts.readField(fieldNamed("level"))?.bitWidth).toBe(32);
    // The reading file's own headers give it 8
    const own = fieldOf(null, "Pack", "level");
    expect(own && ForeignTypeFacts.readField(own)?.bitWidth).toBe(8);
  });

  it("records a bit-field's declared width", () => {
    expect(ForeignTypeFacts.readField(fieldNamed("flags"))?.bitWidth).toBe(12);
  });

  it("keeps a struct field's reading, for the next member step", () => {
    const inner = ForeignTypeFacts.readField(fieldNamed("inner"));
    const bitsOf = (field: IHeaderFieldReading | undefined) =>
      field && ForeignTypeFacts.readField(field)?.bitWidth;

    expect(bitsOf(fieldOf(inner, "Inner", "low"))).toBe(8);
    // A value with no record reads the file's own headers
    expect(bitsOf(fieldOf(null, "Inner", "low"))).toBe(32);
  });

  it("records what calling a function-pointer field gives", () => {
    expect(ForeignTypeFacts.readCall(fieldNamed("reader"))?.typeName).toBe(
      "u32",
    );
    expect(ForeignTypeFacts.readCall(fieldNamed("level"))).toBeUndefined();
  });

  it("asks the record for a field's declaration and its call, else the file's headers", () => {
    const value = ForeignTypeFacts.readOperand(pack, [])!;
    const unrecorded = ForeignTypeFacts.operandType("Pack", reading, null)!;
    const infoOf = (t: typeof value, field: string) =>
      fieldOf(t, "Pack", field)?.info;
    const callOf = (t: typeof value, field: string) => {
      const found = fieldOf(t, "Pack", field);
      return found && ForeignTypeFacts.readCall(found);
    };

    expect(infoOf(value, "level")?.type).toBe("uint32_t");
    expect(infoOf(unrecorded, "level")?.type).toBe("uint8_t");
    expect(infoOf(value, "high")).toBeUndefined();
    expect(callOf(value, "reader")?.typeName).toBe("u32");
    expect(callOf(value, "level")).toBeUndefined();
    expect(callOf(value, "high")).toBeUndefined();
    // other.h's Pack has no function-pointer field
    expect(callOf(unrecorded, "reader")).toBeUndefined();
  });

  it("reads an array typedef's struct fields in its element, which is no struct", () => {
    const inners = ForeignTypeFacts.reading("inners_t", declaring, null);

    expect(
      HeaderReading.elementOf(inners).fields?.map((each) => each.name),
    ).toEqual(["low"]);
    // An array of structs has no fields of its own
    expect(inners.fields).toBeNull();
    expect(HeaderReading.fieldIn(inners, "low")).toBeUndefined();
  });

  it("finds no field the record lacks, whatever the file's headers declare", () => {
    const value = ForeignTypeFacts.readOperand(pack, [])!;

    expect(fieldOf(value, "Pack", "high")).toBeUndefined();
    // Control: a value with no record asks the file's own headers, whose
    // Pack has the field
    const unrecorded = ForeignTypeFacts.operandType("Pack", reading, null)!;
    expect(fieldOf(unrecorded, "Pack", "high")?.info.type).toBe("uint8_t");
  });

  it("measures a header struct from its record, else from the file's headers", () => {
    const value = ForeignTypeFacts.readOperand(pack, [])!;
    const unrecorded = ForeignTypeFacts.operandType("Pack", reading, null)!;

    expect(ForeignTypeFacts.headerStructOf(value, readOwn)).toBe(pack);
    const own = ForeignTypeFacts.headerStructOf(unrecorded, readOwn);
    expect(own?.bits).toBe(16);
    expect(own?.fieldCount).toBe(2);
  });

  it("records no fields of a type that is no struct, and no struct to measure", () => {
    const tally = ForeignTypeFacts.reading("Tally", declaring, null);
    const value = ForeignTypeFacts.readOperand(tally, [])!;

    expect(tally.namesStruct).toBe(false);
    expect(tally.fields).toBeNull();
    expect(value.header).toBe(tally);
    expect(fieldOf(value, "Tally", "count")).toBeUndefined();
    expect(ForeignTypeFacts.headerStructOf(value, readOwn)).toBeUndefined();
  });

  it("carries an array typedef's element reading, as its dimensions carry the typedef's", () => {
    const samples = ForeignTypeFacts.reading("samples_t", declaring, null);
    const value = ForeignTypeFacts.readOperand(samples, [])!;

    expect(value.dimensions).toEqual([3]);
    expect(samples.each?.bits).toBe(16);
    expect(value.header).toBe(samples.each);
  });
});
