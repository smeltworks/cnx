import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import CppResolver from "../../../../../cnx/PARSE/3-Declare/cpp/index";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";

/** The symbols of one C or C++ header, parsed and declared as a run does it */
function headerTable(language: "c" | "cpp", header: string): SymbolTable {
  const table = new SymbolTable();
  if (language === "c") {
    table.addCSymbols(
      CResolver.resolve(HeaderParser.parseC(header).syntax!, "h.h", table)
        .symbols,
    );
  } else {
    table.addCppSymbols(
      CppResolver.resolve(HeaderParser.parseCpp(header).syntax!, "h.hpp", table)
        .symbols,
    );
  }
  return table;
}

export default headerTable;
