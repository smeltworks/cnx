import type ICompilationDeclarator from "./ICompilationDeclarator";

/** ADR-015: an item of a C or C++ parameter list, by the places of its tokens */
interface ICompilationParameter {
  /** Where its first token is */
  readonly from: number;
  /** Where the comma or the parenthesis after its last token is */
  readonly to: number;
  /** The declarator it proves, or null for none */
  readonly declarator: ICompilationDeclarator | null;
}

export default ICompilationParameter;
