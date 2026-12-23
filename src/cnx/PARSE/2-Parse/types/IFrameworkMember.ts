import type ICompilationDeclarator from "./ICompilationDeclarator";

/** ADR-015: one member declaration in a C++ class's body */
interface IFrameworkMember {
  /** Where it starts */
  readonly start: number;
  /** Where the next member's declaration may start */
  readonly end: number;
  /** True for a friend's declaration, which declares no member of the class */
  readonly friend: boolean;
  /**
   * The names it declares: its declarators, a nested class's name, an
   * unscoped enumeration's enumerators
   */
  readonly declarators: readonly ICompilationDeclarator[];
  /** Where the body of the function it defines opens, or -1 for none */
  readonly body: number;
}

export default IFrameworkMember;
