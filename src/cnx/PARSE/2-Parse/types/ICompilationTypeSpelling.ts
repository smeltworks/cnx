import type ICompilationTypeDeclarator from "./ICompilationTypeDeclarator";

/** ADR-015: where a C++ declaration spells the type it gives a name, by the places of its tokens */
interface ICompilationTypeSpelling {
  /**
   * Where its specifiers' first token is: the type its declarator makes
   * another of, which each declarator of the declaration shares, as
   * `unsigned int` in `typedef unsigned int Count, *Pointer;`
   */
  readonly from: number;
  /** Where the token after its specifiers' last is */
  readonly to: number;
  /** Its declarator, which may make another type of the specifiers', as a pointer's `*` does */
  readonly declarator: ICompilationTypeDeclarator;
}

export default ICompilationTypeSpelling;
