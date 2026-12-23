import type ICompilationDeclarator from "./ICompilationDeclarator";

/** ADR-015: a function's definition a C++ file has, by the places of its tokens */
interface ICompilationDefinition {
  /** The declarator of the function it defines */
  readonly declarator: ICompilationDeclarator;
  /** Where its body opens */
  readonly body: number;
  /** Where it ends: past its body, and past each handler a function-try-block has after it */
  readonly end: number;
}

export default ICompilationDefinition;
