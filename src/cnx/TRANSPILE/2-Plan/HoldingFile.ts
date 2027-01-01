import type IProgram from "../../types/IProgram";
import type TExpression from "../../types/syntax/TExpression";

/**
 * The file whose C holds an expression (ADR-016, #2275). A later part of a
 * scope is rendered by its own file and written into the scope's home, so
 * what an expression of that part needs beside it is needed in the home's C.
 */
class HoldingFile {
  /**
   * The home of each scope the run writes from several files, by the scope's
   * path
   *
   * @param scopeHomes by scope name, as `IScopeHomeFacts.homes` holds them
   */
  static homesByScopePath(
    scopeHomes: ReadonlyMap<string, string>,
    program: IProgram,
  ): ReadonlyMap<string, string> {
    return new Map(
      [...scopeHomes].map(([scopeName, home]) => [
        program.scopePathOf(scopeName),
        home,
      ]),
    );
  }

  /** The home of the scope `expression` stands in, or the file that wrote it */
  static of(
    expression: TExpression,
    sourceFile: string,
    program: IProgram,
    homesByScopePath: ReadonlyMap<string, string>,
  ): string {
    const frame = program.lexicalFrameAt(sourceFile, expression.span);
    return homesByScopePath.get(frame.scopePath) ?? sourceFile;
  }
}

export default HoldingFile;
