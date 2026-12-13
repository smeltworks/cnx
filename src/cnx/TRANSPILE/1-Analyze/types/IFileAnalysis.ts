import type IFileTyping from "../../../types/IFileTyping";
import type ITranspileError from "../../../types/ITranspileError";

/** What 2.1 finds in one file, and the typing it hands on (#1991) */
interface IFileAnalysis {
  readonly errors: ITranspileError[];
  /**
   * The file's typing, one record (#1754 review); null when an error stopped
   * the analysis
   */
  readonly typing: IFileTyping | null;
}

export default IFileAnalysis;
