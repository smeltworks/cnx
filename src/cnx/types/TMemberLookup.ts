import type TSymbol from "./symbols/TSymbol";

/** `IProgram.memberOf`, for the one file whose view it answers from */
type TMemberLookup = (scopePath: string, name: string) => TSymbol | undefined;

export default TMemberLookup;
