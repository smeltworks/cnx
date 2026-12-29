/**
 * Where the C of a top-level declaration is written when that is not the
 * file that declares it (ADR-016, #2275). 1.4 Resolve decides each scope's
 * home; this reads it for one declaration.
 */
import type IProgram from "../types/IProgram";
import type TDeclarationSyntax from "../types/syntax/TDeclarationSyntax";

class ScopeHome {
  /**
   * The file whose C holds `declaration`, a declaration of `sourceFile`, when
   * that is another file: the home of the scope it is a later part of. Null
   * for a declaration its own file's C holds.
   */
  static movedTo(
    program: IProgram,
    sourceFile: string,
    declaration: TDeclarationSyntax,
  ): string | null {
    if (declaration.kind !== "scope") return null;
    const home = program.partsOfScope(declaration.name)?.home;
    return home === undefined || home === sourceFile ? null : home;
  }
}

export default ScopeHome;
