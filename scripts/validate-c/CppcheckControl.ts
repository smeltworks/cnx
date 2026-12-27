import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type IToolFailure from "../types/IToolFailure";
import CheckReport from "./CheckReport";
import CppcheckBatches from "./CppcheckBatches";
import FileKinds from "./FileKinds";
import KnownFaults from "./KnownFaults";

/** One of each kind that cppcheck tells apart and the check asks for in C. */
const FAULTS: Readonly<Record<string, string>> = {
  // An error
  "an index out of bounds":
    "int outside(void) { const int cells[2] = {1, 2}; return cells[2]; }",
  // A warning, which cppcheck reports only when it is asked for warnings
  "a sizeof of a sizeof":
    "unsigned long twice(void) { return sizeof(sizeof(int)); }",
};

/**
 * A check of cppcheck itself, on every run. It exits 0 whatever it finds unless
 * it is told not to, so without one option every file would pass (#1811).
 *
 * For each target and language in use it reads files with a known fault, as a
 * batch of generated files is read.
 */
class CppcheckControl {
  /** @param files - the generated files cppcheck is about to read */
  static async run(
    runner: IProcessRunner,
    files: readonly IGeneratedFile[],
  ): Promise<ICheckReport> {
    const failures = await Promise.all(
      FileKinds.split(files).map(([file]) =>
        CppcheckControl.failuresFor(runner, file!),
      ),
    );
    return CheckReport.failed(failures.flat());
  }

  /** @param kind - any file of the kind */
  private static async failuresFor(
    runner: IProcessRunner,
    kind: IGeneratedFile,
  ): Promise<IToolFailure[]> {
    const message = await KnownFaults.problem(kind.language, FAULTS, (path) =>
      CppcheckBatches.run(runner, [{ ...kind, path }]),
    );
    const file = `control, ${FileKinds.nameOf(kind)}`;
    return message === null ? [] : [{ tool: "cppcheck", file, message }];
  }
}

export default CppcheckControl;
