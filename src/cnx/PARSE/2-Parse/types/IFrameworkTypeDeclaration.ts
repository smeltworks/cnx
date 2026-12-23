import type ICompilationTypeSpelling from "./ICompilationTypeSpelling";

/**
 * ADR-015: a C++ declaration that gives a name a type other than a class's
 * whose body the compilation has: a type's alias, a typedef's name, a
 * template's parameter
 */
interface IFrameworkTypeDeclaration {
  /**
   * Where it spells the type, or null where it does not: a template's
   * parameter may be any type
   */
  readonly spelling: ICompilationTypeSpelling | null;
  /**
   * The names of the namespaces around it that hide it from a use at file
   * scope: none for one at file scope, or in a namespace or a linkage block
   * whose declarations are the scope's around it; null for one in a class's
   * body or a template's head, which a use at file scope never finds
   */
  readonly namespaces: readonly string[] | null;
}

export default IFrameworkTypeDeclaration;
