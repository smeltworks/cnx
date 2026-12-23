import type ICompilationDeclarator from "./ICompilationDeclarator";

/**
 * ADR-015: what a declaration in a C or C++ function's body proves of its
 * declarators, by the places of its tokens
 */
interface ICompilationDeclaration {
  /** Its first declarator */
  readonly first: ICompilationDeclarator;
  /** The commas at its top level, each between a declarator and the next */
  readonly commas: readonly number[];
}

export default ICompilationDeclaration;
