import type TSymbol from "../../../types/symbols/TSymbol";

/**
 * A symbol, and a file that declares it. `symbol.sourceFile` alone cannot say
 * which files do: a scope reopened in several files is one symbol, placed at
 * its first block (#1334), and a file that includes only a later one declares
 * it all the same (#2275).
 */
interface ISymbolDeclaration {
  readonly declaredIn: string;
  readonly symbol: TSymbol;
}

export default ISymbolDeclaration;
