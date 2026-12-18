/**
 * Which declarations a file makes public: the one rule, applied once per file
 * by 1.4 Resolve to the file's settled symbols.
 *
 * 2.2 Plan used to apply it itself, as `PublicInterface.isHeaderVisible`,
 * while it decided the file's header. The rule reads only the file's own
 * declarations, so 1.4 is the first pass that can apply it, and every later
 * pass reads the stored answer (`IProgram.exportsOf`) rather than asking again.
 */
import type IFileExports from "../../types/IFileExports";
import type TSymbol from "../../types/symbols/TSymbol";
import ScopeUtils from "../../utils/ScopeUtils";

class FileExports {
  /**
   * What a file makes public, from its settled symbols and the `.cnx` files
   * it includes
   */
  static of(
    symbols: readonly TSymbol[],
    cnxIncludes: ReadonlyArray<{ path: string }>,
  ): IFileExports {
    const declarations = Object.freeze(
      symbols.filter((symbol) => FileExports.isPublicDeclaration(symbol)),
    );
    return Object.freeze({
      declarations,
      gives: FileExports.givesOf(declarations, symbols, cnxIncludes),
    });
  }

  /**
   * ADR-010: what a file that includes this one gets from it. A file that
   * declares nothing public still gives what it includes when it is a
   * relay, so one include can stand for a group of files. A top-level
   * `main` makes the file a program, which is not a relay whatever it
   * includes.
   */
  private static givesOf(
    declarations: readonly TSymbol[],
    symbols: readonly TSymbol[],
    cnxIncludes: ReadonlyArray<{ path: string }>,
  ): IFileExports["gives"] {
    if (declarations.length > 0) {
      return "declarations";
    }
    if (symbols.some((symbol) => FileExports.isTopLevelMain(symbol))) {
      return "nothing";
    }
    return cnxIncludes.length > 0 ? "includes" : "nothing";
  }

  /**
   * Whether this symbol is a declaration another file can use, on its own
   * account.
   */
  private static isPublicDeclaration(symbol: TSymbol): boolean {
    // #1300: `visibility` is the declared fact, on every kind. Four kinds used
    // to carry none, so their collectors hardcoded an exported flag and every
    // `private` struct, enum and bitmap reached the public header.
    if (symbol.visibility !== "public") {
      return false;
    }

    // A scope is a container, not a declaration: its members are collected as
    // symbols in their own right, and each counts on its own account. Counting
    // the scope made a file of private members write a header holding only
    // include guards.
    //
    // A register is a declaration like any other (#1453): its accessors are
    // how a file that includes this one reaches the hardware.
    if (symbol.kind === "scope") {
      return false;
    }

    return !FileExports.isTopLevelMain(symbol);
  }

  /**
   * ADR-030: `main` has external linkage but is called by the C runtime, never
   * by another translation unit, so a prototype serves no consumer. MISRA
   * C:2012 Rule 8.4 exempts it for that reason while requiring a visible
   * declaration for every other external-linkage definition.
   *
   * Scoped members are not exempt: a `main` inside `scope Sample` transpiles to
   * `Sample__main`, which is an ordinary cross-file callee.
   */
  private static isTopLevelMain(symbol: TSymbol): boolean {
    return (
      symbol.kind === "function" &&
      symbol.name === "main" &&
      ScopeUtils.isGlobalScopePath(symbol.scopePath)
    );
  }
}

export default FileExports;
