import type ILocalDeclaration from "../../../types/ILocalDeclaration";
import type IAnalysisContext from "../types/IAnalysisContext";

/** The declaration 1.4 framed for a declaring identifier in a function body */
class FramedDeclaration {
  static at(
    identifier: { line: number; column: number },
    context: Pick<IAnalysisContext, "program" | "sourceFile">,
  ): ILocalDeclaration | null {
    const frame = context.program.lexicalFrameAt(
      context.sourceFile,
      identifier,
    );
    return (
      frame.declarations.find(
        (d) =>
          d.span.line === identifier.line &&
          d.span.column === identifier.column,
      ) ?? null
    );
  }
}

export default FramedDeclaration;
