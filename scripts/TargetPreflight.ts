import { dirname } from "node:path";

import TargetMatrix from "./TargetMatrix";
import TestUtils from "./test-utils";
import SourceModule from "./utils/SourceModule";

/** Whether this machine can compile for the targets the fixtures are for. */
class TargetPreflight {
  /**
   * What is missing, and the command that installs it, or null when nothing is.
   * Every check that needs the targets' compilers asks before it starts, so
   * that a missing one stops it once and does not pass for a result.
   */
  static problem(matrix: TargetMatrix): string | null {
    const rootDir = SourceModule.rootDir;
    const problems = matrix.preflight((unit, mode, toolchain) =>
      TestUtils.compileTranslationUnit(
        unit,
        dirname(unit),
        rootDir,
        mode,
        toolchain,
        false,
      ),
    );
    if (problems.length === 0) return null;
    return [
      "the target matrix cannot compile for every target:",
      ...problems.map((problem) => `  ${problem}`),
      `Install the cross toolchains: ${TargetMatrix.installCommand(rootDir)}`,
    ].join("\n");
  }
}

export default TargetPreflight;
