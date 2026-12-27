import { dirname } from "node:path";

import TargetMatrix from "./TargetMatrix";
import SourceModule from "./utils/SourceModule";
import TranslationUnit from "./utils/TranslationUnit";

/** Whether this machine can compile for the targets the fixtures are for. */
class TargetPreflight {
  /**
   * What is missing, and the command that installs it, or null when nothing is.
   * Every check that needs the targets' compilers asks before it starts, so
   * that a missing one stops it once and does not pass for a result.
   */
  static problem(matrix: TargetMatrix): string | null {
    const problems = matrix.preflight((unit, mode, toolchain) =>
      TranslationUnit.compile(unit, dirname(unit), mode, toolchain, false),
    );
    if (problems.length === 0) return null;
    return [
      "the target matrix cannot compile for every target:",
      ...problems.map((problem) => `  ${problem}`),
      `Install the cross toolchains: ${TargetMatrix.installCommand(SourceModule.rootDir)}`,
    ].join("\n");
  }
}

export default TargetPreflight;
