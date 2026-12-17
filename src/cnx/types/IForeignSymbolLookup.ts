import type IResolvedSymbols from "./IResolvedSymbols";

/**
 * What the operand typer reads about C and C++ headers (#1668). Structural,
 * so no shared contract names `SymbolTable`, which satisfies it. Each member
 * is the one `IResolvedSymbols` declares, so its signature is written once.
 */
interface IForeignSymbolLookup {
  readonly getCSymbol: IResolvedSymbols["getCSymbol"];
  readonly getCppSymbol: IResolvedSymbols["getCppSymbol"];
  readonly getCOverloads: IResolvedSymbols["getCOverloads"];
  readonly getCppOverloads: IResolvedSymbols["getCppOverloads"];
  /** #2116: the (owner, member) lookup */
  readonly getCppMembers: IResolvedSymbols["getCppMembers"];
  readonly getStructFieldInfo: IResolvedSymbols["getStructFieldInfo"];
  readonly getStructFields: IResolvedSymbols["getStructFields"];
  readonly isOpaqueType: IResolvedSymbols["isOpaqueType"];
  /** #1975: why a header struct has no length, or null when its fields sum */
  readonly getStructLayout: IResolvedSymbols["getStructLayout"];
  /** Whether a header struct's fields are every member it declares */
  readonly structMembersListed: IResolvedSymbols["structMembersListed"];
  /** The header a header struct's fields are read from */
  readonly getStructHeader: IResolvedSymbols["getStructHeader"];
  /** A header struct's declaration in the header whose fields are read */
  readonly getStructDeclaration: IResolvedSymbols["getStructDeclaration"];
}

export default IForeignSymbolLookup;
