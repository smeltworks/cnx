import { join } from "node:path";

import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import TargetMatrix from "../TargetMatrix";
import TargetPreflight from "../TargetPreflight";
import type ICheckReport from "../types/ICheckReport";
import type ICorpus from "../types/ICorpus";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type IToolFailure from "../types/IToolFailure";
import type IValidateOptions from "../types/IValidateOptions";
import FileScanner from "../utils/FileScanner";
import CheckReport from "./CheckReport";
import ClangTidy from "./ClangTidy";
import ClangTidyControl from "./ClangTidyControl";
import CppcheckBatches from "./CppcheckBatches";
import CppcheckControl from "./CppcheckControl";
import Flawfinder from "./Flawfinder";
import FlawfinderControl from "./FlawfinderControl";
import GeneratedFiles from "./GeneratedFiles";
import MisraCheck from "./MisraCheck";

/** How much of what a tool printed about one file is printed. */
const PRINTED_LINES = 5;

/** What `npm run validate:c` does once it knows which checks to run. */
class ValidateC {
  /**
   * Run the checks over the generated files, and print what they report.
   *
   * All checks start at once and share `runner`. Their reports are printed in
   * the order of `options.tools`, whichever check finishes first.
   *
   * @returns whether they all passed
   */
  static async run(
    runner: IProcessRunner,
    corpus: ICorpus,
    options: IValidateOptions,
  ): Promise<boolean> {
    const cFiles = FileScanner.findFiles(corpus.dir, ".test.c");
    const cppFiles = FileScanner.findFiles(corpus.dir, ".test.cpp");
    console.log(
      `Found ${cFiles.length} C files and ${cppFiles.length} C++ files`,
    );
    const paths = [...cFiles, ...cppFiles];
    if (paths.length === 0) {
      console.log(
        "No test files found — run integration tests first (npm test)",
      );
      return false;
    }

    const checks: Promise<ICheckReport>[] = [];
    // flawfinder reads the text alone, so it is not told what a file is for
    if (options.tools.some((tool) => tool !== "flawfinder")) {
      // cppcheck and clang-tidy learn what a file's target is from the compiler
      // for it. Without that compiler they would read the file as something it
      // is not, so the check stops (#1811)
      const matrix = new TargetMatrix(NodeFileSystem.instance);
      const problem = TargetPreflight.problem(matrix);
      if (problem !== null) {
        console.error(`Error: ${problem}`);
        return false;
      }
      const { files, report } = GeneratedFiles.read(paths, matrix.catalog);
      checks.push(
        Promise.resolve(report),
        ...ValidateC.startOnFiles(runner, corpus, options, files),
      );
    }
    if (options.tools.includes("flawfinder")) {
      console.log(`Running flawfinder on ${paths.length} files...`);
      checks.push(FlawfinderControl.run(runner), Flawfinder.run(runner, paths));
    }
    return ValidateC.printReports(checks);
  }

  /** Start the checks that read a file for its target. */
  private static startOnFiles(
    runner: IProcessRunner,
    corpus: ICorpus,
    options: IValidateOptions,
    files: readonly IGeneratedFile[],
  ): Promise<ICheckReport>[] {
    const includeDir = join(corpus.dir, "include");
    const checks: Promise<ICheckReport>[] = [];
    if (options.tools.includes("cppcheck")) {
      console.log(`Running cppcheck on ${files.length} files...`);
      checks.push(
        CppcheckControl.run(runner, files),
        CppcheckBatches.run(runner, files),
      );
    }
    if (options.tools.includes("clang-tidy")) {
      console.log(
        `Running clang-tidy on ${files.length} files, for errors only: its warnings are not reported (#1126)...`,
      );
      checks.push(
        ClangTidyControl.run(runner, files, includeDir),
        ...files.map((file) => ClangTidy.run(runner, file, includeDir)),
      );
    }
    if (options.tools.includes("misra")) {
      const storePath = corpus.misraResults;
      const { full } = options;
      checks.push(
        MisraCheck.run(runner, files, { includeDir, storePath, full }),
      );
    }
    return checks;
  }

  /** @returns whether no check has a failure */
  private static async printReports(
    checks: readonly Promise<ICheckReport>[],
  ): Promise<boolean> {
    const reports: ICheckReport[] = [];
    for (const check of checks) {
      const report = await check;
      for (const skip of report.skipped) ValidateC.print("SKIP", skip);
      for (const failure of report.failures) ValidateC.print("FAIL", failure);
      reports.push(report);
    }
    const { failures, skipped } = CheckReport.join(reports);
    console.log();
    if (skipped.length > 0) {
      console.log(
        `${skipped.length} file(s) could not be analyzed and do not fail the check: their fixtures are marked test-transpile-only and test-uncompilable`,
      );
    }
    if (failures.length > 0) {
      console.error(`${failures.length} validation failure(s)`);
    }
    return failures.length === 0;
  }

  private static print(outcome: "FAIL" | "SKIP", problem: IToolFailure): void {
    const print = outcome === "FAIL" ? console.error : console.log;
    print(`${outcome} [${problem.tool}] ${problem.file}`);
    if (problem.message) {
      for (const line of ValidateC.excerpt(problem.message)) {
        print(`  ${line}`);
      }
    }
  }

  /**
   * The first line of a message, which says what it is about, then its errors,
   * and then the rest, for as many lines as are printed. They keep their order.
   * clang-tidy can print 149 lines of usage before the error that stopped it.
   */
  private static excerpt(message: string): string[] {
    const lines = message.split("\n");
    const isTelling = (index: number) =>
      index === 0 || /\berror:/i.test(lines[index]!);
    const indexes = [...lines.keys()];
    return [
      ...indexes.filter(isTelling),
      ...indexes.filter((index) => !isTelling(index)),
    ]
      .slice(0, PRINTED_LINES)
      .sort((a, b) => a - b)
      .map((index) => lines[index]!);
  }
}

export default ValidateC;
