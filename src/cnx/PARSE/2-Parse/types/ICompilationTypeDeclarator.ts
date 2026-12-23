/**
 * ADR-015: a declarator that makes the type a C++ declaration gives a name
 * of the type its specifiers spell, by the places of its tokens
 */
interface ICompilationTypeDeclarator {
  /** Where its first token is */
  readonly from: number;
  /** Where the token after its last is */
  readonly to: number;
  /**
   * Where the name it declares is; -1 for a type-id's, which declares none,
   * as `*` in `using Pointer = int *;`
   */
  readonly name: number;
}

export default ICompilationTypeDeclarator;
