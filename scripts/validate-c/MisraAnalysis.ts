/**
 * Runs cppcheck's MISRA addon on one C file and decides whether it fails.
 */

import { existsSync, readFileSync, rmSync } from "node:fs";

import MisraBaseline from "../misra-baseline";
import MisraDump from "../misra-dump";
import IAddonReading from "../types/IAddonReading";
import IMisraResult from "../types/IMisraResult";
import IToolFailure from "../types/IToolFailure";
import IProcessRunner from "../types/IProcessRunner";
import ToolRun from "./ToolRun";

/**
 * What tells a file that cppcheck stopped at from one with style notes in it:
 * the exit status is 1 for both, and whatever stops cppcheck or its addon has
 * the severity `error`. The code after that point was not checked. A list of
 * the ids would be a copy of cppcheck's own, which grows with its versions
 * (#1811).
 *
 * A bug that cppcheck finds is an `error` too, and fails the file here as it
 * does in cppcheck's own checks.
 */
const ERROR_LINE = /:\d+:\d+: error: /;

/**
 * The one error that stops nothing: the addon says it of a single expression
 * whose type it does not know, and checks the rest of the file.
 */
const UNKNOWN_TYPE = "[misra-config]";

class MisraAnalysis {
  /** Analyze one file, with the arguments `MisraBaseline.buildArgs` gave. */
  static async run(
    runner: IProcessRunner,
    file: string,
    args: readonly string[],
  ): Promise<IMisraResult> {
    const reading = await MisraAnalysis.read(runner, file, args);
    const failure = reading.failure ?? MisraAnalysis.judge(file, reading);
    return {
      failures: failure === null ? [] : [failure],
      filesRead: MisraDump.filesRead(reading.dump),
    };
  }

  /** Run cppcheck and its addon on one file, and collect what they wrote. */
  static async read(
    runner: IProcessRunner,
    file: string,
    args: readonly string[],
  ): Promise<IAddonReading> {
    const end = await ToolRun.run(runner, "cppcheck", args);
    // `--dump` keeps the dump the addon read; it is read once and removed,
    // so the tree stays clean (#1285)
    const dumpFile = `${file}.dump`;
    const dump = existsSync(dumpFile) ? readFileSync(dumpFile, "utf-8") : "";
    rmSync(dumpFile, { force: true });

    // Exit 0 is no findings at all
    if (end === null) return { failure: null, output: "", dump };
    const unfinished = ToolRun.unfinished(end);
    if (unfinished !== null) {
      const failure = MisraAnalysis.failure(file, unfinished);
      return { failure, output: "", dump };
    }
    return { failure: null, output: ToolRun.output(end), dump };
  }

  /**
   * MisraBaseline owns the cppcheck invocation and the failure decision:
   *   - buildArgs() enables `--enable=style` so the addon actually reports (#1057)
   *   - findFailures() fails only on un-baselined rules in cnx-generated code
   * cppcheck exits 1 on ANY enabled finding (including non-MISRA style noise),
   * so we parse the captured output and decide ourselves.
   */
  private static judge(
    file: string,
    reading: IAddonReading,
  ): IToolFailure | null {
    const errors = reading.output
      .split("\n")
      .filter((line) => ERROR_LINE.test(line) && !line.includes(UNKNOWN_TYPE));
    if (errors.length > 0) {
      return MisraAnalysis.failure(file, errors.join("\n"));
    }
    // A `cppcheck-suppress` comment in the file can hide what stopped cppcheck.
    // The dump check, a named Rule 11.9 guard (MISRA_GUARDS), needs one too
    if (!MisraDump.hasAnalysis(reading.dump)) {
      return MisraAnalysis.failure(
        file,
        "cppcheck analyzed nothing in this file",
      );
    }
    const violations = MisraBaseline.findFailures([
      ...MisraBaseline.parseViolations(reading.output),
      ...MisraDump.findings(reading.dump),
    ]);
    if (violations.length === 0) return null;
    return MisraAnalysis.failure(
      file,
      violations.map((violation) => violation.raw).join("\n"),
    );
  }

  private static failure(file: string, message: string): IToolFailure {
    return { tool: "MISRA", file, message };
  }
}

export default MisraAnalysis;
