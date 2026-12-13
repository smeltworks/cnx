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
  /**
   * What a file that includes this one gets from it (ADR-010): its public
   * declarations; what it includes, when it declares nothing public, has
   * no top-level `main` and includes a `.cnx` file (a relay); or nothing,
   * which makes including it an error (E0520). 2.2 Plan writes a header for
   * a file that gives anything (ADR-030).
   */
  readonly gives: "declarations" | "includes" | "nothing";
}

export default IFileExports;
