import type IResolvedSymbols from "../types/IResolvedSymbols";
import ForeignTypeFacts from "./ForeignTypeFacts";

/** What following a C or C++ header's typedefs asks of the symbols */
type TTypedefLookup = Pick<IResolvedSymbols, "getCSymbol" | "getCppSymbol">;

/** One typedef on a type's chain, and the type it declares */
interface ITypedefLink {
  /** The type the typedef declares: `const char*` for `text_t` */
  readonly type: string;
  /**
   * Whether the typedef was declared const. 1.3 keeps a leading `const`
   * apart from `type`: `typedef const char* text_t`
   */
  readonly isConst: boolean;
  /** Whether the pointer the typedef spells is itself const: `char* const` */
  readonly isConstPointer: boolean;
  /** `typedef char *names_t[4]` is an array of four `char*` */
  readonly arrayDimensions: ReadonlyArray<number | string>;
  /**
   * Whether the typedef names a function type, `typedef uint8_t
   * Handler(int32_t)`, which 1.2 decides from its declarator
   */
  readonly isFunctionType: boolean;
}

/**
 * The typedefs a C type names, followed (#2541, #2602): `text_t`, then the
 * `const char*` it declares. A C++ header's typedef or `using` alias is one
 * too (Devin, #2746). The one walk of a typedef chain: what each reader asks
 * of the chain is the reader's own.
 */
class TypedefChain {
  /**
   * The typedefs followed from `type`, in order. The chain ends at a name
   * that is no typedef, or at one already followed.
   */
  static of(type: string, symbols: TTypedefLookup | null): ITypedefLink[] {
    const links: ITypedefLink[] = [];
    if (symbols === null) return links;
    const seen = new Set<string>();
    let name = TypedefChain.unqualified(type);
    while (!seen.has(name)) {
      seen.add(name);
      const symbol = ForeignTypeFacts.foreignSymbol(symbols, name);
      if (symbol?.kind !== "type" || typeof symbol.type !== "string") break;
      links.push({
        type: symbol.type,
        isConst: "isConst" in symbol && symbol.isConst === true,
        isConstPointer:
          "isConstPointer" in symbol && symbol.isConstPointer === true,
        arrayDimensions:
          "arrayDimensions" in symbol ? (symbol.arrayDimensions ?? []) : [],
        isFunctionType:
          "isFunctionType" in symbol && symbol.isFunctionType === true,
      });
      name = TypedefChain.unqualified(symbol.type);
    }
    return links;
  }

  /**
   * Whether a type is `void`, itself or through its typedefs, as a vendor
   * header's `typedef void VOID;` spells it. No variable is `void`, so a C++
   * one the walk meets is a typedef: the parser loses the `typedef` before an
   * `__attribute__`.
   */
  static namesVoid(type: string, symbols: TTypedefLookup | null): boolean {
    const seen = new Set<string>();
    let name: string | undefined = type;
    while (name !== undefined) {
      const end = TypedefChain.endOf(name, symbols);
      if (end === "void") return true;
      if (seen.has(end)) return false;
      seen.add(end);
      const lost = symbols?.getCppSymbol(end);
      name = lost?.kind === "variable" ? lost.type : undefined;
    }
    return false;
  }

  /** The type `type`'s typedefs lead to, without `const` or `volatile` */
  private static endOf(type: string, symbols: TTypedefLookup | null): string {
    const last = TypedefChain.of(type, symbols).at(-1);
    return TypedefChain.unqualified(last?.type ?? type);
  }

  /** A type's spelling without `const` or `volatile` */
  static unqualified(type: string): string {
    return type
      .replaceAll(/\b(?:const|volatile)\b/g, "")
      .replaceAll(/\s+/g, " ")
      .trim();
  }
}

export default TypedefChain;
