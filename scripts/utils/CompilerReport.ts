import type IToolResult from "../types/IToolResult";

/** A line in which GCC says what is wrong with a file */
const PROBLEM = /warning:|error:|sorry, unimplemented:/;

/** What a compile that failed has to say. */
class CompilerReport {
  /**
   * The first five lines in which the compiler says what is wrong. A compile
   * that was stopped, or a compiler that did not start, has judged nothing, so
   * how it ended is all there is.
   */
  static of(run: IToolResult): string[] {
    if (run.status === null) return [run.end];
    const lines = (run.stderr || run.stdout || run.end).split("\n");
    const problems = lines.filter((line) => PROBLEM.test(line));
    return problems.length > 0 ? problems.slice(0, 5) : lines.slice(0, 1);
  }
}

export default CompilerReport;
