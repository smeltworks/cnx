/**
 * ADR-016: the parts of every scope, decided once. A scope's home is the
 * file of the first part the run reaches, and its parts follow in that order.
 *
 * 1.1 Discover says in which order the run reaches its files, and 1.3 Declare
 * says where each scope is declared. This is the first pass that holds both,
 * so every later reader takes the answer from here.
 */
import type IFileSymbols from "../../types/IFileSymbols";
import type IScopeParts from "../../types/IScopeParts";

class ScopeParts {
  /**
   * @param files one `IFileSymbols` per file, in declaration order
   * @param reachOrder the files' paths in the order the run reaches their
   *   text. A file it does not list follows the listed ones, in declaration
   *   order.
   * @returns each scope's parts, by the scope's path
   */
  static derive(
    files: ReadonlyArray<IFileSymbols>,
    reachOrder: readonly string[],
  ): ReadonlyMap<string, IScopeParts> {
    const position = new Map<string, number>();
    for (const path of reachOrder) {
      position.set(path, position.size);
    }
    for (const file of files) {
      if (!position.has(file.sourceFile)) {
        position.set(file.sourceFile, position.size);
      }
    }
    const filesByScope = new Map<string, Set<string>>();
    for (const file of files) {
      for (const symbol of file.symbols) {
        if (symbol.kind !== "scope") continue;
        let declaring = filesByScope.get(symbol.cnxScopedName);
        if (declaring === undefined) {
          declaring = new Set();
          filesByScope.set(symbol.cnxScopedName, declaring);
        }
        declaring.add(file.sourceFile);
      }
    }
    const parts = new Map<string, IScopeParts>();
    for (const [scopePath, declaring] of filesByScope) {
      const at = (path: string): number => position.get(path) ?? 0;
      const [home, ...later] = [...declaring].sort(
        (left, right) => at(left) - at(right),
      );
      parts.set(scopePath, { home, files: [home, ...later] });
    }
    return parts;
  }

  /**
   * The files that declare an earlier part of the scope at `scopePath` than
   * `sourceFile` does: the parts whose C is written above this file's part in
   * the scope's home, so the ones whose members this part can name (ADR-016,
   * ADR-030: define before use). Empty for the home, and for a file that
   * declares no part of the scope.
   */
  static earlierFiles(
    scopeParts: ReadonlyMap<string, IScopeParts>,
    scopePath: string,
    sourceFile: string,
  ): readonly string[] {
    const files = scopeParts.get(scopePath)?.files ?? [];
    const position = files.indexOf(sourceFile);
    return position > 0 ? files.slice(0, position) : [];
  }
}

export default ScopeParts;
