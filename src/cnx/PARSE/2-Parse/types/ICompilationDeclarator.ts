/** ADR-015: a declarator a C or C++ declaration proves, by the places of its tokens */
interface ICompilationDeclarator {
  /** Where its name is */
  readonly name: number;
  /**
   * Where the parameter list after it opens: right after the name for a
   * function's, after the operator's symbol for an operator function's,
   * after the parentheses for a pointer to a function; -1 for none
   */
  readonly parameters: number;
}

export default ICompilationDeclarator;
