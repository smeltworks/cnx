import type IFileTyping from "./IFileTyping";
import type IProgramSyntax from "./syntax/IProgramSyntax";

/**
 * What the run keeps of one file once 2.1 Analyze is done with it (#1932).
 *
 * Plain data only: 2.2 Plan and 2.3 Render read `program`, and the parse tree
 * and token stream 1.2 produced are released before either begins, so nothing
 * after 2.1 can reach them.
 */
interface IAnalyzedFile {
  readonly program: IProgramSyntax;
  readonly declarationCount: number;
  /**
   * 2.1's typing of the file, which 2.2 plans from and 2.3 renders with, one
   * record (#1754 review); null when 2.1 analyzed nothing (parse-only mode)
   * or stopped on an error, neither of which 2.2 plans
   */
  readonly typing: IFileTyping | null;
}

export default IAnalyzedFile;
