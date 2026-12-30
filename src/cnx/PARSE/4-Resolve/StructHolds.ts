/**
 * ADR-030 (#2275): which struct holds which, the order that gives C's
 * definitions, and the structs that hold themselves. Decided once, for every
 * file.
 *
 * A struct holds the struct that is the type of one of its fields, or of an
 * element of one. C defines a struct after every struct it holds. Outside a
 * scope that is the order of the source, since a type is named after its
 * definition. A scope declares its types in any order (ADR-016), so the order
 * C needs is found from the fields: this is the first pass that holds every
 * file's settled fields, and no later pass, which sees one file, can follow a
 * chain of them.
 *
 * A struct that holds itself, directly or through others, has no such order
 * and no size. That is the one case in which a scope's types cannot be
 * ordered.
 */
import type TSymbol from "../../types/symbols/TSymbol";
import type IStructSymbol from "../../types/symbols/IStructSymbol";
import type TType from "../../types/TType";
import type IStructHolds from "./types/IStructHolds";

class StructHolds {
  /**
   * @param symbolsByFile every file's settled symbols
   * @param reachOrder the files in the order the run reaches them, which is
   *   the order the parts of a scope are written in
   */
  static derive(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    reachOrder: readonly string[],
  ): IStructHolds {
    const structs = StructHolds.structsOf(symbolsByFile, reachOrder);
    const heldBy = new Map<string, readonly string[]>();
    for (const struct of structs.values()) {
      heldBy.set(
        struct.fullyQualifiedCName,
        StructHolds.heldBy(struct).filter((name) => structs.has(name)),
      );
    }
    return {
      rankByCName: StructHolds.rank(heldBy),
      chainTo: (held, holder) => {
        const chain = StructHolds.chain(heldBy, held, holder);
        return (
          chain?.map((name) => structs.get(name)?.cnxScopedName ?? name) ?? null
        );
      },
    };
  }

  /** The run's cnx structs by C name, in the order their files are reached */
  private static structsOf(
    symbolsByFile: ReadonlyMap<string, ReadonlyArray<TSymbol>>,
    reachOrder: readonly string[],
  ): ReadonlyMap<string, IStructSymbol> {
    const files = [
      ...reachOrder,
      ...[...symbolsByFile.keys()].filter((file) => !reachOrder.includes(file)),
    ];
    const structs = new Map<string, IStructSymbol>();
    for (const file of files) {
      for (const symbol of symbolsByFile.get(file) ?? []) {
        if (symbol.kind !== "struct") continue;
        if (!structs.has(symbol.fullyQualifiedCName)) {
          structs.set(symbol.fullyQualifiedCName, symbol);
        }
      }
    }
    return structs;
  }

  /** The C names of the structs `struct` holds, each once, in field order */
  private static heldBy(struct: IStructSymbol): string[] {
    const held = new Set<string>();
    for (const field of struct.fields.values()) {
      const name = StructHolds.structNameOf(field.type);
      if (name !== null) held.add(name);
    }
    return [...held];
  }

  /** The struct a field of this type holds: its own, or its elements' */
  private static structNameOf(type: TType): string | null {
    if (type.kind === "struct") return type.name;
    if (type.kind === "array")
      return StructHolds.structNameOf(type.elementType);
    return null;
  }

  /**
   * Each struct's place, in the order it was met, moved below every struct it
   * holds. One on a chain that leads back to itself is placed where the
   * chain is met: it is an error, and has no order.
   */
  private static rank(
    heldBy: ReadonlyMap<string, readonly string[]>,
  ): ReadonlyMap<string, number> {
    const rankByCName = new Map<string, number>();
    const entered = new Set<string>();
    const place = (name: string): void => {
      if (entered.has(name)) return;
      entered.add(name);
      for (const held of heldBy.get(name) ?? []) place(held);
      rankByCName.set(name, rankByCName.size);
    };
    for (const name of heldBy.keys()) place(name);
    return rankByCName;
  }

  /** The C names from `from` to `to` along the fields, or null for no chain */
  private static chain(
    heldBy: ReadonlyMap<string, readonly string[]>,
    from: string,
    to: string,
  ): readonly string[] | null {
    const seen = new Set<string>();
    const walk = (name: string): readonly string[] | null => {
      if (name === to) return [name];
      if (seen.has(name)) return null;
      seen.add(name);
      for (const held of heldBy.get(name) ?? []) {
        const rest = walk(held);
        if (rest !== null) return [name, ...rest];
      }
      return null;
    };
    return walk(from);
  }
}

export default StructHolds;
