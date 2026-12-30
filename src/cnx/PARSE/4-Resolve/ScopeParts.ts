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
import type TSymbol from "../../types/symbols/TSymbol";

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
   * The files whose part of the scope at `scopePath` shows `sourceFile` its
   * members of `memberKind`, as values, with no include between the two files
   * (ADR-016). Empty for a file that declares no part of the scope.
   */
  static filesShowing(
    scopeParts: ReadonlyMap<string, IScopeParts>,
    scopePath: string,
    sourceFile: string,
    memberKind: TSymbol["kind"],
  ): readonly string[] {
    const files = scopeParts.get(scopePath)?.files ?? [];
    const at = files.indexOf(sourceFile);
    if (at < 0) return [];
    return ScopeParts.partsShowing(
      files,
      at,
      ScopeParts.NAMED_FROM_EVERY_PART.has(memberKind),
    );
  }

  /**
   * The files whose part of the scope at `scopePath` shows `sourceFile` the
   * types it declares, with no include between the two files (ADR-016): a
   * function named as a type (ADR-029) is one of them. Empty for a file that
   * declares no part of the scope.
   */
  static filesShowingTypes(
    scopeParts: ReadonlyMap<string, IScopeParts>,
    scopePath: string,
    sourceFile: string,
  ): readonly string[] {
    const files = scopeParts.get(scopePath)?.files ?? [];
    const at = files.indexOf(sourceFile);
    return at < 0 ? [] : ScopeParts.partsShowing(files, at, false);
  }

  /**
   * The kinds of member a part names from every other part of its scope: its
   * storage, and its functions
   */
  private static readonly NAMED_FROM_EVERY_PART: ReadonlySet<TSymbol["kind"]> =
    new Set(["variable", "register", "function"]);

  /**
   * Of a scope's files in part order, those whose part shows its members to
   * the part at `at`. The one statement of what a part sees of the others.
   *
   * A variable or a register is storage, which the program holds before any
   * function runs. A function of a part names one that any other part
   * declares, and it shadows a global of its name there (ADR-057); the binder
   * holds an initializer to the parts above it (`isLaterPart`). A function of
   * the scope is called from any part (ADR-030), and `CallGraph` holds a call
   * from outside the scope to the parts above it. A type is named after its
   * definition (ADR-030), so a part names the types of the parts before it,
   * whose C the scope's home writes above its own.
   *
   * @param everyPart whether the members asked about are named from every
   *   part, or from the parts after their own alone
   */
  private static partsShowing(
    files: readonly string[],
    at: number,
    everyPart: boolean,
  ): readonly string[] {
    return everyPart
      ? files.filter((_file, index) => index !== at)
      : files.slice(0, at);
  }

  /**
   * By file, the files whose parts show the file their types as well as
   * their storage and functions: those that declare an earlier part of a scope the file declares a part
   * of, each once, in the order the run reaches them. The file's header and
   * its C name what only their headers declare. A file that declares only
   * homes has no entry.
   *
   * @param reachOrder as `derive` takes it
   */
  static earlierFilesByFile(
    scopeParts: ReadonlyMap<string, IScopeParts>,
    reachOrder: readonly string[],
  ): ReadonlyMap<string, readonly string[]> {
    return ScopeParts.partFilesByFile(scopeParts, reachOrder, (files, at) =>
      ScopeParts.partsShowing(files, at, false),
    );
  }

  /**
   * By file, the files whose parts show the file their storage and functions
   * and no type: those that declare a later part of a scope the file declares
   * a part of, each once, in the order the run reaches them. The file's C
   * names their variables and calls their functions, so it needs their
   * headers; its header names nothing of theirs. A file that declares only last parts has no entry.
   *
   * @param reachOrder as `derive` takes it
   */
  static laterFilesByFile(
    scopeParts: ReadonlyMap<string, IScopeParts>,
    reachOrder: readonly string[],
  ): ReadonlyMap<string, readonly string[]> {
    return ScopeParts.partFilesByFile(scopeParts, reachOrder, (files, at) =>
      ScopeParts.laterParts(files, at),
    );
  }

  /**
   * Whether `otherFile` declares a part of the scope at `scopePath` that is
   * written below the part `sourceFile` declares: one that shows it its
   * storage and functions, and no type
   */
  static isLaterPart(
    scopeParts: ReadonlyMap<string, IScopeParts>,
    scopePath: string,
    sourceFile: string,
    otherFile: string,
  ): boolean {
    const files = scopeParts.get(scopePath)?.files ?? [];
    const at = files.indexOf(sourceFile);
    return at >= 0 && ScopeParts.laterParts(files, at).includes(otherFile);
  }

  /**
   * Of a scope's files in part order, those whose part shows the part at
   * `at` its storage and functions, and no type
   */
  private static laterParts(
    files: readonly string[],
    at: number,
  ): readonly string[] {
    const earlier = new Set(ScopeParts.partsShowing(files, at, false));
    return ScopeParts.partsShowing(files, at, true).filter(
      (file) => !earlier.has(file),
    );
  }

  /**
   * By file, the part files `pick` takes from each scope the file declares a
   * part of, each once, in the order the run reaches them
   *
   * @param pick from a scope's files in part order and the file's place
   *   among them, the files wanted
   */
  private static partFilesByFile(
    scopeParts: ReadonlyMap<string, IScopeParts>,
    reachOrder: readonly string[],
    pick: (files: readonly string[], at: number) => readonly string[],
  ): ReadonlyMap<string, readonly string[]> {
    const picked = new Map<string, Set<string>>();
    for (const parts of scopeParts.values()) {
      for (const [at, file] of parts.files.entries()) {
        const wanted = pick(parts.files, at);
        if (wanted.length === 0) continue;
        let held = picked.get(file);
        if (held === undefined) {
          held = new Set();
          picked.set(file, held);
        }
        for (const path of wanted) held.add(path);
      }
    }
    const position = new Map(reachOrder.map((path, index) => [path, index]));
    const at = (path: string): number =>
      position.get(path) ?? reachOrder.length;
    const ordered = new Map<string, readonly string[]>();
    for (const [file, held] of picked) {
      ordered.set(
        file,
        [...held].sort((left, right) => at(left) - at(right)),
      );
    }
    return ordered;
  }
}

export default ScopeParts;
