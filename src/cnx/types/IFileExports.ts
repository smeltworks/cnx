import type TSymbol from "./symbols/TSymbol";

/**
 * What a file makes public: the declarations a file that includes it can use.
 *
 * Decided once per file by 1.4 Resolve and read through `IProgram.exportsOf`.
 * 2.2 Plan decides from it whether the file writes a header and what the
 * header declares.
 */
interface IFileExports {
  /**
   * The file's public declarations, in collection order. A scope is not one:
   * it contains declarations, which are collected in their own right. Nor is
   * a `main` at file scope: the C runtime calls it, and no other file can
   * (ADR-030).
   */
  readonly declarations: ReadonlyArray<TSymbol>;
}

export default IFileExports;
