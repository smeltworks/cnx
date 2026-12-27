import { dirname } from "node:path";

import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type IToolFailure from "../types/IToolFailure";
import CheckReport from "./CheckReport";
import ClangArguments from "./ClangArguments";
import ToolRun from "./ToolRun";

/** What clang-tidy does is written here, and not left to its surroundings. */
const OPTIONS = [
  // It would look for a `.clang-tidy` file in every folder above the file
  "--config={}",
  // The checks that versions up to 21 run by default. From 22 on none is on,
  // and clang-tidy stops.
  "--checks=clang-diagnostic-*,clang-analyzer-*",
];

/** Runs clang-tidy on one generated file: it has no batch mode. */
class ClangTidy {
  /**
   * A file that clang-tidy reports an error in is one it could not analyze:
   * with the checks it runs here, only the compiler's own errors are errors.
   * What its checks find are warnings, and no report has them (#1126).
   *
   * @param includeDir - the corpus's shared include directory. The file's own
   *   directory and its project's include folders are searched too.
   */
  static async run(
    runner: IProcessRunner,
    file: IGeneratedFile,
    includeDir: string,
  ): Promise<ICheckReport> {
    const end = await ToolRun.run(runner, "clang-tidy", [
      file.path,
      ...OPTIONS,
      "--",
      ...ClangArguments.of(file),
      "-I",
      includeDir,
      "-I",
      dirname(file.path),
      ...[...file.includeDirs, ...file.folders].flatMap((folder) => [
        "-I",
        folder,
      ]),
    ]);
    if (end === null) return CheckReport.CLEAN;

    const unfinished = ToolRun.unfinished(end);
    const output = ToolRun.output(end);
    const errors = output
      .split("\n")
      .filter((line) => line.includes("error:"))
      .join("\n");
    if (unfinished === null && errors !== "") {
      return CheckReport.unanalyzed(
        ClangTidy.problem(file, errors),
        file.uncompilable,
      );
    }
    // It did not get as far as an error in the file, so the file's marker does
    // not explain it
    const message = unfinished ?? (output || end.message);
    return CheckReport.failed([ClangTidy.problem(file, message)]);
  }

  private static problem(file: IGeneratedFile, message: string): IToolFailure {
    return { tool: "clang-tidy", file: file.path, message };
  }
}

export default ClangTidy;
