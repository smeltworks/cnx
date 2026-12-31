/**
 * ADR-030 (#2275): which variable of a scope is declared from which, the
 * order that gives C's definitions, and the variables declared from
 * themselves. Decided once, for every file.
 *
 * A variable of a scope needs the variables of that scope its initializer
 * and its array sizes name. C defines a variable after every variable it is
 * declared from. Outside a scope that is the order of the source, since a
 * variable is named after its declaration closes. A scope declares its
 * variables in any order (ADR-016), so the order C needs is found from the
 * names: 1.3 Declare records what each declaration writes, and this is the
 * first pass that holds them together with the binder, which says what a
 * written name is where it is written (ADR-057). A variable is the same one
 * however it is spelled: `N`, `this.N` and `global.S.N` in scope `S`.
 *
 * A variable declared from itself through others has no such order and no
 * value. That is the one case in which a scope's variables cannot be
 * ordered.
 */
import type IBinderContext from "../../types/IBinderContext";
import type IFileSymbols from "../../types/IFileSymbols";
import type ISourceSpan from "../../types/ISourceSpan";
import type TSymbol from "../../types/symbols/TSymbol";
import type IVariableSymbol from "../../types/symbols/IVariableSymbol";
import DependencyOrder from "../../utils/DependencyOrder";
import WrittenBinding from "../../utils/WrittenBinding";
import type IVariableNeeds from "./types/IVariableNeeds";

type TPosition = Pick<ISourceSpan, "line" | "column">;

/** One name of a declaration that is a variable of the declared one's scope */
interface INeed {
  readonly sourceFile: string;
  readonly at: TPosition;
  readonly needer: IVariableSymbol;
  readonly needed: IVariableSymbol;
}

class VariableNeeds {
  /**
   * @param files every file's `IFileSymbols`
   * @param symbolsByFile every file's settled symbols
   * @param reachOrder the files in the order the run reaches them, which is
   *   the order the parts of a scope are written in
   * @param binder 1.4's lookups, which say what a written name is
   */
  static derive(
    files: ReadonlyArray<Pick<IFileSymbols, "sourceFile" | "variableReads">>,
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    reachOrder: readonly string[],
    binder: IBinderContext["program"],
  ): IVariableNeeds {
    const needs = new Map<string, string[]>();
    const scopedNames = new Map<string, string>();
    for (const variable of VariableNeeds.variablesOf(
      symbolsByFile,
      reachOrder,
    )) {
      needs.set(variable.fullyQualifiedCName, []);
      scopedNames.set(variable.fullyQualifiedCName, variable.cnxScopedName);
    }
    const found = files.flatMap((file) =>
      VariableNeeds.needsOf(
        file,
        symbolsByFile.get(file.sourceFile) ?? [],
        binder,
      ),
    );
    for (const need of found) {
      needs
        .get(need.needer.fullyQualifiedCName)
        ?.push(need.needed.fullyQualifiedCName);
    }
    const cycles = new Map<string, Map<string, ReadonlyArray<string>>>();
    for (const need of found) {
      const back = DependencyOrder.chain(
        needs,
        need.needed.fullyQualifiedCName,
        need.needer.fullyQualifiedCName,
      );
      if (back === null) continue;
      const inFile = cycles.get(need.sourceFile) ?? new Map();
      cycles.set(need.sourceFile, inFile);
      inFile.set(
        VariableNeeds.key(need.at),
        [need.needer.fullyQualifiedCName, ...back].map(
          (cName) => scopedNames.get(cName) ?? cName,
        ),
      );
    }
    return { rankByCName: DependencyOrder.rank(needs), cycles };
  }

  /** How a written name is found again: by where it is written */
  static key(at: TPosition): string {
    return `${at.line}:${at.column}`;
  }

  /** The run's scope variables, in the order their files are reached */
  private static variablesOf(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    reachOrder: readonly string[],
  ): IVariableSymbol[] {
    const files = [
      ...reachOrder,
      ...[...symbolsByFile.keys()].filter((file) => !reachOrder.includes(file)),
    ];
    return files.flatMap((file) =>
      (symbolsByFile.get(file) ?? []).filter(
        (symbol): symbol is IVariableSymbol =>
          symbol.kind === "variable" && symbol.scopePath !== "",
      ),
    );
  }

  /**
   * Each name a file's scope variables are declared with that is a variable
   * of the declared one's scope. A variable's own name does not bind in its
   * declaration (ADR-030), so none needs itself here.
   */
  private static needsOf(
    file: Pick<IFileSymbols, "sourceFile" | "variableReads">,
    symbols: ReadonlyArray<TSymbol>,
    binder: IBinderContext["program"],
  ): INeed[] {
    const context = { sourceFile: file.sourceFile, program: binder };
    const found: INeed[] = [];
    for (const reads of file.variableReads) {
      const needer = symbols.find(
        (symbol): symbol is IVariableSymbol =>
          symbol.kind === "variable" &&
          symbol.scopePath === reads.scopePath &&
          symbol.name === reads.variable,
      );
      if (needer === undefined) continue;
      for (const name of reads.names) {
        // Past any scope name the spelling starts with (`global.S.N`)
        const bound = WrittenBinding.of(
          name.root,
          name.name,
          name.ops,
          name.at,
          context,
        ).binding;
        if (
          bound?.kind === "variable" &&
          bound.symbol.scopePath === reads.scopePath
        ) {
          found.push({
            sourceFile: file.sourceFile,
            at: name.at,
            needer,
            needed: bound.symbol,
          });
        }
      }
    }
    return found;
  }
}

export default VariableNeeds;
