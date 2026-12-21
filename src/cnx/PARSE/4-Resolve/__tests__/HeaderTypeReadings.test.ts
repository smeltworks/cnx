/**
 * #2531: 1.4 Resolve reads a header's type named in a cnx declaration once, in
 * the declaring file's own headers, and records it on the declaration's type.
 */
import { describe, it, expect } from "vitest";
import SymbolTable from "../../3-Declare/SymbolTable";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import HeaderTypeReadings from "../HeaderTypeReadings";

/** No name is a cnx type the declaring file can see */
const NO_CNX_TYPES = (): boolean => false;

/** The headers of a file that reads `name` as `type` */
function headersDeclaring(name: string, type: string): SymbolTable {
  const table = new SymbolTable();
  table.addCSymbol({
    sourceFile: "levels.h",
    span: TestSourceSpan.at(1),
    sourceLanguage: ESourceLanguage.C,
    visibility: "public",
    kind: "type",
    name,
    type,
  });
  return table;
}

/**
 * The headers of a file that reads `Alias` as `typedef Shared Alias;`, where
 * `Shared` is a struct of two fields recorded with `layout`, if any
 */
function headersAliasing(layout: "union" | "bit-packed" | null): SymbolTable {
  const table = headersDeclaring("Alias", "Shared");
  table.addStructField(
    "Shared",
    "narrow",
    "uint8_t",
    undefined,
    undefined,
    "levels.h",
  );
  table.addStructField(
    "Shared",
    "wide",
    "uint16_t",
    undefined,
    undefined,
    "levels.h",
  );
  if (layout !== null) table.setStructLayout("Shared", layout, "levels.h");
  return table;
}

describe("HeaderTypeReadings.readerFor (#2531)", () => {
  // ADR-015: a union is one part, whatever typedef names it, so the fact is
  // read where the typedefs lead, not from the name the file wrote
  it("reads a union through a typedef naming it as a union", () => {
    const read = HeaderTypeReadings.readerFor(
      headersAliasing("union"),
      NO_CNX_TYPES,
      null,
    );

    expect(read("Alias", false)?.isUnion).toBe(true);
  });

  it("reads a struct, a bit-packed one too, as no union", () => {
    for (const layout of [null, "bit-packed"] as const) {
      const read = HeaderTypeReadings.readerFor(
        headersAliasing(layout),
        NO_CNX_TYPES,
        null,
      );

      expect(read("Alias", false)?.isUnion).toBe(false);
    }
  });

  it("records a header's typedef as the declaring file's headers make it", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      NO_CNX_TYPES,
      null,
    );

    const reading = read("Level", false);

    expect(reading?.element).toEqual({
      typeName: "u32",
      category: "unsigned",
      bitWidth: 32,
      structTypeName: null,
      handleTypeName: null,
    });
    expect(reading?.bits).toBe(32);
  });

  it("reads a name once for every declaration naming it", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      NO_CNX_TYPES,
      null,
    );

    const first = read("Level", false);

    expect(first).not.toBeNull();
    expect(read("Level", false)).toBe(first);
    // A C++ name is a header's whatever the file's cnx types are, so it is
    // a reading of its own
    expect(read("Level", true)).not.toBe(first);
  });

  it("records nothing when the declaring file reads no header", () => {
    const read = HeaderTypeReadings.readerFor(
      new SymbolTable().seenFrom(new Set()),
      NO_CNX_TYPES,
      null,
    );

    expect(read("Level", false)).toBeNull();
  });

  it("records nothing for a cnx type, though a header names it too", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      (cName) => cName === "Level",
      null,
    );

    expect(read("Level", false)).toBeNull();
  });

  it("records nothing for a name no header declares", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      NO_CNX_TYPES,
      null,
    );

    expect(read("EMode", false)).toBeNull();
  });

  it("records an external type its headers cannot walk, with no element", () => {
    const read = HeaderTypeReadings.readerFor(
      new SymbolTable(),
      NO_CNX_TYPES,
      null,
    );

    expect(read("Vector<uint32_t>", true)).toEqual({
      element: null,
      dimensions: [],
      volatile: false,
      spelling: null,
      named: null,
      bits: null,
      fieldCount: null,
      namesStruct: false,
      noValue: null,
      pointer: false,
      call: null,
      fields: null,
      membersListed: false,
      header: null,
      isUnion: false,
      declaration: null,
      each: null,
    });
  });
});
