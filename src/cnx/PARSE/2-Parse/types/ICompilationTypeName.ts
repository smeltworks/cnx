import type ICompilationTypeSpelling from "./ICompilationTypeSpelling";

/** ADR-015: a name a C++ typedef gives a type, by the places of its tokens */
interface ICompilationTypeName {
  /** Where the name is */
  readonly name: number;
  /**
   * Where the typedef spells the type, or null where its declarator is not
   * read, so that the type may be any
   */
  readonly spelling: ICompilationTypeSpelling | null;
}

export default ICompilationTypeName;
