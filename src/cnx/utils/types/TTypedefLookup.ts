import type IResolvedSymbols from "../../types/IResolvedSymbols";

/** What following a C or C++ header's typedefs asks of the symbols */
type TTypedefLookup = Pick<IResolvedSymbols, "getCSymbol" | "getCppSymbol">;

export default TTypedefLookup;
