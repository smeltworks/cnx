/**
 * Runs cppcheck's MISRA addon on one C file and decides whether it fails.
 *
 * `MisraKey` hashes this module with all it imports, so a change to how a
 * finding is judged makes every remembered result stale. Keep anything that
 * takes part in the decision reachable from here.
 */

import { existsSync, readFileSync, rmSync } from "node:fs";

import MisraBaseline from "../misra-baseline";
import MisraDump from "../misra-dump";
import IAddonReading from "../types/IAddonReading";
import IMisraResult from "../types/IMisraResult";
import IToolFailure from "../types/IToolFailure";
import IProcessRunner from "../types/IProcessRunner";

const TIMEOUT_MS = 60000;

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
    const failed = await runner.run("cppcheck", args, TIMEOUT_MS);
    // `--dump` keeps the dump the addon read; it is read once and removed,
    // so the tree stays clean (#1285)
    const dumpFile = `${file}.dump`;
    const dump = existsSync(dumpFile) ? readFileSync(dumpFile, "utf-8") : "";
    rmSync(dumpFile, { force: true });

    // Exit 0 is no findings at all
    if (failed === null) return { failure: null, output: "", dump };
    // Exit 1 is the expected "findings present" signal; any other status
    // means cppcheck itself failed to run, which must not pass silently.
    if (failed.status !== 1) {
      const message = failed.stderr || failed.stdout || failed.message;
      return {
        failure: MisraAnalysis.failure(file, message),
        output: "",
        dump,
      };
    }
    const output = `${failed.stdout || ""}\n${failed.stderr || ""}`;
    return { failure: null, output, dump };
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
    // An `#error` arm stops cppcheck before the addon reads the file, and its
    // exit status is the same 1, so a file it never analyzed passed (#1147).
    if (reading.output.includes("[preprocessorErrorDirective]")) {
      return MisraAnalysis.failure(file, reading.output);
    }
    // The dump check is a named Rule 11.9 guard (MISRA_GUARDS): a file cppcheck
    // analyzed with no dump is a check that did not run, never a clean one
    if (reading.dump === "") {
      return MisraAnalysis.failure(
        file,
        `cppcheck wrote no ${file}.dump, so MisraDump checked nothing`,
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
