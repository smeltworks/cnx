import type IForeignSymbolLookup from "../types/IForeignSymbolLookup";

/** A C or C++ header symbol by name: C first, then C++ */
class ForeignSymbol {
  static of(
    lookup: Pick<IForeignSymbolLookup, "getCSymbol" | "getCppSymbol">,
    name: string,
  ) {
    return lookup.getCSymbol(name) ?? lookup.getCppSymbol(name);
  }
}

export default ForeignSymbol;
