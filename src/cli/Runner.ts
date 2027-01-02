/**
 * Runner
 * Executes the transpiler with the given configuration
 */

import { basename, resolve } from "node:path";
import ICliConfig from "./types/ICliConfig";
import ResultPrinter from "./ResultPrinter";
import RunPipeline from "./RunPipeline";
import ITranspilerResult from "./types/ITranspilerResult";
import InputExpansion from "../cnx/PARSE/1-Discover/InputExpansion";

/**
 * Execute the transpiler
 */
class Runner {
  /**
   * Execute the transpiler with the given configuration
   * @param config - CLI configuration
   * @returns the exit code
   */
  static async execute(config: ICliConfig): Promise<number> {
    const resolvedInput = resolve(config.input);
    const pipeline = RunPipeline.of(config);
    if (typeof pipeline === "string") {
      console.error(`Error: ${pipeline}`);
      return 1;
    }

    if (InputExpansion.isCppEntryPoint(resolvedInput)) {
      console.log(`Scanning ${basename(resolvedInput)} for cnx includes...`);
    }

    const result = await pipeline.transpile({ kind: "files" });

    if (InputExpansion.isCppEntryPoint(resolvedInput)) {
      this._printCppEntryPointResult(result, resolvedInput);
    }

    ResultPrinter.print(result);
    return result.success ? 0 : 1;
  }

  /**
   * Print result message for C/C++ entry point scanning.
   */
  private static _printCppEntryPointResult(
    result: ITranspilerResult,
    resolvedInput: string,
  ): void {
    // #1541: this function summarizes a SUCCESSFUL scan. A failed one is
    // described by its diagnostic, which `ResultPrinter` prints, so returning
    // here hides nothing.
    //
    // Both branches below were wrong for a failed run, in different ways. The
    // zero branch fired on `filesProcessed === 0` alone, so a run that failed
    // with E0509 -- a generated header naming a source that is not there --
    // was told "No cnx files found ... 1. Create a .cnx file": the user's
    // problem was a path, and the advice was to start over. Guarding only that
    // branch then sent the same run to the other one, which announced
    // `Found 0 cnx source file(s): ` with an empty list.
    //
    // Both conditions, not `errors.length` alone. A PARTIAL failure -- three
    // sources discovered, one of which fails to transpile -- must keep its
    // summary: `ResultPrinter`'s failure branch prints only "Compilation
    // failed" and no file list, so this is the only line naming the files that
    // did process. Suppressing on errors alone would have described the one
    // file that failed and nothing about the two that succeeded.
    if (result.errors.length > 0 && result.filesProcessed === 0) {
      return;
    }

    if (result.filesProcessed === 0) {
      console.log("No cnx files found in include tree. To get started:");
      console.log("  1. Create a .cnx file (e.g., led.cnx)");
      console.log("  2. Run: cnx led.cnx");
      console.log("  3. Include the generated header in your C/C++ code");
      console.log(`  4. Re-run: cnx ${basename(resolvedInput)}`);
    } else {
      const fileNames = result.files
        .map((f) => basename(f.sourcePath))
        .join(", ");
      console.log(
        `Found ${result.filesProcessed} cnx source file(s): ${fileNames}`,
      );
    }
  }
}

export default Runner;
