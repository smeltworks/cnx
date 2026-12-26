import { dirname } from "node:path";

import IExecFailure from "../../src/cnx/utils/types/IExecFailure";
import FixtureFiles from "../headers/FixtureFiles";
import IProcessRunner from "../types/IProcessRunner";
import IToolFailure from "../types/IToolFailure";
import ToolRun from "./ToolRun";

/** Runs clang-tidy on one generated file: it has no batch mode. */
class ClangTidy {
  /**
   * @param includeDir - the corpus's shared include directory. With the file's
   *   own directory it resolves includes, which reduces false positives from
   *   missing headers.
   */
  static run(
    runner: IProcessRunner,
    file: string,
    includeDir: string,
  ): Promise<IToolFailure[]> {
    const standard =
      FixtureFiles.modeOf(file) === "cpp" ? "-std=c++14" : "-std=c99";
    return ToolRun.failures(
      runner,
      {
        tool: "clang-tidy",
        file,
        command: "clang-tidy",
        args: [file, "--", standard, "-I", includeDir, "-I", dirname(file)],
      },
      ClangTidy.errors,
    );
  }

  /**
   * The `error:` lines on stderr, or null when there are none. stdout is read
   * only when stderr is empty. clang-tidy prints the errors it finds in a file
   * on stdout, and their number on stderr, so those are not reported: #1811.
   */
  private static errors(end: IExecFailure): string | null {
    const output = end.stderr || end.stdout || end.message;
    const lines = output.split("\n").filter((line) => line.includes("error:"));
    return lines.length === 0 ? null : lines.slice(0, 5).join("\n");
  }
}

export default ClangTidy;
