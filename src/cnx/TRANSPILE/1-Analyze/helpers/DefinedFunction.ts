import invariant from "../../../utils/invariant";
import type ITypingContext from "../../../types/ITypingContext";
import type IFunctionSymbol from "../../../types/symbols/IFunctionSymbol";
import type IFunctionDeclarationSyntax from "../../../types/syntax/IFunctionDeclarationSyntax";
import type IProgramMember from "../../../types/syntax/IProgramMember";

/** The symbol 1.3 declared for a function a file defines */
class DefinedFunction {
  static symbolOf(
    member: IProgramMember,
    fn: IFunctionDeclarationSyntax,
    context: Pick<ITypingContext, "program" | "sourceFile">,
  ): IFunctionSymbol {
    const { program, sourceFile } = context;
    const scopePath =
      member.scope === null ? "" : program.scopePathOf(member.scope);
    const symbol = program.memberOf(sourceFile, scopePath, fn.name);
    invariant(
      symbol?.kind === "function",
      `3-Declare declares every function defined ('${fn.name}')`,
    );
    return symbol;
  }
}

export default DefinedFunction;
