import ESourceLanguage from "./types/ESourceLanguage";
import type TAnySymbol from "../types/symbols/TAnySymbol";

/** Which cnx declarations the linker resolves across files */
class Linkage {
  /**
   * True when the symbol is a cnx declaration emitted with external linkage.
   *
   * Only variables and functions have linkage in C; a typedef or an enumeration
   * constant names nothing the linker resolves.
   */
  static isExternal(symbol: TAnySymbol): boolean {
    if (symbol.sourceLanguage !== ESourceLanguage.Cnx) {
      return false;
    }
    if (symbol.kind !== "variable" && symbol.kind !== "function") {
      return false;
    }
    return symbol.visibility === "public";
  }
}

export default Linkage;
