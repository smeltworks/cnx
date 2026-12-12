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

describe("HeaderTypeReadings.readerFor (#2531)", () => {
  it("records a header's typedef as the declaring file's headers make it", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      NO_CNX_TYPES,
      null,
    );

    const reading = read({ kind: "struct", name: "Level" });

    expect(reading?.element).toEqual({
      typeName: "u32",
      category: "unsigned",
      bitWidth: 32,
    });
    expect(reading?.bits).toBe(32);
  });

  it("reads a name once for every declaration naming it", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      NO_CNX_TYPES,
      null,
    );

    const first = read({ kind: "struct", name: "Level" });

    expect(first).not.toBeNull();
    expect(read({ kind: "struct", name: "Level" })).toBe(first);
    // A C++ name is a header's whatever the file's cnx types are, so it is
    // a reading of its own
    expect(read({ kind: "external", name: "Level" })).not.toBe(first);
  });

  it("records nothing when the declaring file reads no header", () => {
    const read = HeaderTypeReadings.readerFor(null, NO_CNX_TYPES, null);

    expect(read({ kind: "struct", name: "Level" })).toBeNull();
  });

  it("records nothing for a cnx type, though a header names it too", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      (cName) => cName === "Level",
      null,
    );

    expect(read({ kind: "struct", name: "Level" })).toBeNull();
  });

  it("records nothing for a name no header declares", () => {
    const read = HeaderTypeReadings.readerFor(
      headersDeclaring("Level", "uint32_t"),
      NO_CNX_TYPES,
      null,
    );

    expect(read({ kind: "enum", name: "EMode" })).toBeNull();
  });

  it("records an external type its headers cannot walk, with no element", () => {
    const read = HeaderTypeReadings.readerFor(
      new SymbolTable(),
      NO_CNX_TYPES,
      null,
    );

    expect(read({ kind: "external", name: "Vector<uint32_t>" })).toEqual({
      element: null,
      dimensions: [],
      volatile: false,
      spelling: null,
      named: null,
      bits: null,
      fieldCount: null,
      namesStruct: false,
      fields: null,
      each: null,
    });
  });
});
