import Program from "../../PARSE/4-Resolve/Program";
import SymbolTable from "../../PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../../utils/types/ESourceLanguage";
import TestSourceSpan from "../../types/__testUtils__/testSourceSpan";
import type TranspileState from "../TranspileState";

const installed = new WeakMap<TranspileState, SymbolTable>();

/**
 * A test's writable symbol table for a `TranspileState`. Production passes
 * after 1.4 read the table only off `state.program.symbolTableFor(file)`
 * (#1991, #2474), so a test that seeds symbols installs its table under a
 * `Program`, the way 1.4 hands it on, for a file the state is generating.
 */
class TestSymbolTable {
  static install(
    state: TranspileState,
    table: SymbolTable = new SymbolTable(),
  ): SymbolTable {
    installed.set(state, table);
    state.program = Program.build([], { cppMode: false, symbolTable: table });
    state.sourcePath ??= "test.cnx";
    return table;
  }

  /**
   * Declare `name` in `table` as a C header's `struct name { ... };` with no
   * typedef, which C names with the `struct` keyword (#196)
   */
  static declareTaggedStruct(
    table: SymbolTable,
    name: string,
    sourceFile = "test.h",
  ): void {
    table.addCSymbol({
      kind: "struct",
      name,
      sourceFile,
      span: TestSourceSpan.at(1),
      sourceLanguage: ESourceLanguage.C,
      visibility: "public",
      isUnion: false,
      needsStructKeyword: true,
    });
  }

  /** The table installed on `state`, installing an empty one if none is. */
  static of(state: TranspileState): SymbolTable {
    return installed.get(state) ?? TestSymbolTable.install(state);
  }
}

export default TestSymbolTable;
