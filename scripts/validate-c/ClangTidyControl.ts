import TargetMatrix from "../TargetMatrix";
import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type IToolFailure from "../types/IToolFailure";
import CheckReport from "./CheckReport";
import CLANG_ERRORS from "./CLANG_ERRORS";
import ClangTidy from "./ClangTidy";
import ControlFiles from "./ControlFiles";
import FileKinds from "./FileKinds";
import KnownFaults from "./KnownFaults";

/** No target has an `int` of three bytes. */
const FAULTS: Readonly<Record<string, string>> = {
  ...CLANG_ERRORS,
  "a false static assertion": '_Static_assert(sizeof(int) == 3, "int_bits");',
};

/**
 * A check of clang-tidy itself, on every run. That it is silent about a file
 * says something only if it speaks up about a wrong one. It did not, so every
 * file passed (#1811).
 *
 * For each target and language in use it reads small files the way it reads a
 * generated one. The right one states what the target catalog says of the
 * target, and passes only if clang compiles for that target. Each of the others
 * has a fault, and has to be reported.
 */
class ClangTidyControl {
  /** @param files - the generated files clang-tidy is about to read */
  static async run(
    runner: IProcessRunner,
    files: readonly IGeneratedFile[],
    includeDir: string,
  ): Promise<ICheckReport> {
    const failures = await Promise.all(
      FileKinds.split(files).map(([file]) =>
        ClangTidyControl.failuresFor(runner, file!, includeDir),
      ),
    );
    return CheckReport.failed(failures.flat());
  }

  /** @param kind - any file of the kind */
  private static async failuresFor(
    runner: IProcessRunner,
    kind: IGeneratedFile,
    includeDir: string,
  ): Promise<IToolFailure[]> {
    const { language, compiler } = kind;
    const read = (path: string) =>
      ClangTidy.run(
        runner,
        { ...kind, path, transpileOnly: false },
        includeDir,
      );
    const [right, problem] = await Promise.all([
      ControlFiles.during((write) =>
        read(
          write(
            `right.${language}`,
            TargetMatrix.modelProbeSource(compiler.row),
          ),
        ),
      ),
      KnownFaults.problem(language, FAULTS, read),
    ]);
    const messages = right.failures.map(
      (failure) =>
        `it fails a file that says of the target what the catalog does:\n${failure.message}`,
    );
    if (problem !== null) messages.push(problem);
    const file = `control, ${FileKinds.nameOf(kind)}`;
    return messages.map((message) => ({ tool: "clang-tidy", file, message }));
  }
}

export default ClangTidyControl;
