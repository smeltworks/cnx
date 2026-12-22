import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import type ICTypeContext from "../types/ICTypeContext";

/**
 * A C type context over a test's symbols (#2774): C mode, with no
 * `<stdint.h>` name the compiler's macros define, no enum and no cnx
 * function. With no symbols, it follows no typedef.
 */
class TestCTypeContext {
  static of(
    symbolTable: ICTypeContext["symbolTable"] = new SymbolTable(),
  ): ICTypeContext {
    return {
      symbolTable,
      program: {
        headerIntegerType: () => null,
        knownEnums: () => new Set<string>(),
        symbolByCName: () => undefined,
        cppMode: () => false,
      },
      symbols: null,
    };
  }
}

export default TestCTypeContext;
