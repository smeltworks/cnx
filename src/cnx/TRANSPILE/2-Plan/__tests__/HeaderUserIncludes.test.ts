/**
 * A header carries the source's own C includes when a type it names can be
 * declared only by one of them: here, a name that nothing cnx read declares,
 * which ADR-030 lets a file that includes a C header write (`time_t` with
 * `<time.h>` reached through another header).
 */
import { describe, it, expect, beforeEach } from "vitest";
import HeaderUserIncludes from "../HeaderUserIncludes";
import HeaderTestSymbols from "../__testUtils__/HeaderTestSymbols";
import SymbolTable from "../../../PARSE/3-Declare/SymbolTable";
import TestSymbolUtils from "../../../PARSE/3-Declare/cnx/__tests__/testSymbolUtils";
import type TType from "../../../types/TType";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";

let symbolTable: SymbolTable;

/** A name 1.4 settled as a struct, as it settles one nothing declares */
const settledStruct = (name: string): TType => ({ kind: "struct", name });

const needed = (type: TType): boolean =>
  HeaderUserIncludes.needed(
    [HeaderTestSymbols.variable("value", type)],
    symbolTable,
    null,
  );

describe("HeaderUserIncludes.needed, a name nothing cnx read declares", () => {
  beforeEach(() => {
    symbolTable = new SymbolTable();
  });

  it("carries the C includes for a type no file or header declares", () => {
    expect(needed(settledStruct("time_t"))).toBe(true);
  });

  it("looks through an array to its element", () => {
    expect(
      needed({
        kind: "array",
        elementType: settledStruct("time_t"),
        dimensions: [4],
      }),
    ).toBe(true);
  });

  it("carries nothing for a cnx struct the run declares", () => {
    symbolTable.addTSymbol({
      ...TestSymbolUtils.base({ kind: "struct", name: "Reading" }),
      fields: new Map(),
    });
    expect(needed(settledStruct("Reading"))).toBe(false);
  });

  it.each(["uint_fast8_t", "size_t", "bool"])(
    "carries nothing for %s, a C type the language knows by name",
    (name) => {
      expect(needed({ kind: "external", name })).toBe(false);
    },
  );

  // Once a run reads <stdint.h>, a header the run read declares `uint8_t`
  // too, and the name is still one the header gets from <stdint.h>
  it("carries nothing for a C type the language knows by name, though a header the run read declares it", () => {
    symbolTable.addCSymbol({
      name: "uint8_t",
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "stdint.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "unsigned char",
    });
    expect(needed({ kind: "external", name: "uint8_t" })).toBe(false);
  });

  // #2160: a parameter's unsized `string` has no capacity for the string
  // type to record, so 1.4 settles it as the name `string`, which no file
  // declares. It is the language's own type, written as `const char*`.
  it("carries nothing for a parameter's unsized string", () => {
    expect(needed(settledStruct("string"))).toBe(false);
  });

  // A C++ template instance gets no forward declaration at all, so a
  // signature that names one needs the includes too. A variable of one never
  // reaches this question: the header does not declare it (PublicInterface).
  it("carries the C includes for a parameter of a template instance", () => {
    const external: TType = { kind: "external", name: "Buffer<256, 16>" };
    expect(
      HeaderUserIncludes.needed(
        [HeaderTestSymbols.function("measure", external)],
        symbolTable,
        null,
      ),
    ).toBe(true);
  });
});
