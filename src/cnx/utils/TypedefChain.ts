import ForeignTypeFacts from "./ForeignTypeFacts";
import type ITypedefLink from "./types/ITypedefLink";
import type TTypedefLookup from "./types/TTypedefLookup";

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
    const seen = new Set<string>();
    let name = TypedefChain.unqualified(type);
    while (!seen.has(name)) {
      seen.add(name);
      const link = TypedefChain.link(name, symbols);
      if (link === null) break;
      links.push(link);
      name = TypedefChain.unqualified(link.type);
    }
    return links;
  }

  /** The typedef `name` names; null for any other name */
  static link(
    name: string,
    symbols: TTypedefLookup | null,
  ): ITypedefLink | null {
    const symbol =
      symbols === null
        ? undefined
        : ForeignTypeFacts.foreignSymbol(symbols, name);
    if (symbol?.kind !== "type" || typeof symbol.type !== "string") return null;
    return {
      type: symbol.type,
      isConst: "isConst" in symbol && symbol.isConst === true,
      isConstPointer:
        "isConstPointer" in symbol && symbol.isConstPointer === true,
      arrayDimensions:
        "arrayDimensions" in symbol ? (symbol.arrayDimensions ?? []) : [],
      isFunctionType:
        "isFunctionType" in symbol && symbol.isFunctionType === true,
    };
  }

  /**
   * Whether a type is `void`, itself or through its typedefs, as a vendor
   * header's `typedef void VOID;` spells it
   */
  static namesVoid(type: string, symbols: TTypedefLookup | null): boolean {
    const last = TypedefChain.of(type, symbols).at(-1);
    return TypedefChain.unqualified(last?.type ?? type) === "void";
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
