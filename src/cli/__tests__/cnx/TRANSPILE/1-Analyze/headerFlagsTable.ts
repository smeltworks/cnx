import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";

/**
 * A C header's struct, `HeaderFlags`, as 1.3 registers it: an 8-bit field
 * `whole` and a 3-bit bit-field `part`
 */
function headerFlagsTable(): SymbolTable {
  const header = "flags.h";
  const table = new SymbolTable();
  table.addCSymbol({
    name: "HeaderFlags",
    kind: "struct",
    sourceLanguage: ESourceLanguage.C,
    sourceFile: header,
    span: TestSourceSpan.at(1),
    visibility: "public",
    isUnion: false,
  });
  table.addStructField(
    "HeaderFlags",
    "whole",
    "uint8_t",
    undefined,
    undefined,
    header,
  );
  table.addStructField("HeaderFlags", "part", "uint8_t", undefined, 3, header);
  return table;
}

export default headerFlagsTable;
