import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type TTestMode from "../types/TTestMode";
import TargetMatrix from "../TargetMatrix";
import CFileArguments from "./CFileArguments";
import CheckReport from "./CheckReport";
import ToolRun from "./ToolRun";

const SHARED_ARGUMENTS = [
  "--error-exitcode=1",
  "--enable=warning,performance",
  "--suppress=unusedFunction",
  "--suppress=missingIncludeSystem",
  "--suppress=unusedVariable",
  "--suppress=uninitMemberVar:*fixtures/*",
  // CppMessage.hpp uses #ifdef __cplusplus with class/struct variants; not a real ODR violation
  "--suppress=ctuOneDefinitionRuleViolation:*CppMessage.hpp*",
  // Generated test code patterns that cppcheck flags as redundant but are
  // intentional (e.g., `bool a = true; if (a) { ... }` in edge-case tests)
  "--suppress=identicalInnerCondition",
  "--suppress=identicalConditionAfterEarlyExit",
  // Float clamp macros use ternary guards that cppcheck can't reason through
  "--suppress=floatConversionOverflow",
  "--quiet",
];

/** The arguments each language adds, and how the report names its runs. */
const LANGUAGES: Readonly<
  Record<
    TTestMode,
    { readonly tool: string; readonly label: string; readonly args: string[] }
  >
> = {
  c: { tool: "cppcheck", label: "C files", args: [] },
  cpp: {
    tool: "cppcheck-cpp",
    label: "C++ files",
    args: [
      // C++ mode gets an additional ODR suppression: manually-written C/C++ test headers
      // (TestConfig.h, comprehensive-cpp.hpp, etc.) define common struct names that
      // create false positive ODR violations with transpiler-generated .test.hpp files.
      // C mode still catches real ODR violations between transpiler-generated .c files.
      "--suppress=ctuOneDefinitionRuleViolation",
      "--language=c++",
      "--std=c++14",
    ],
  },
};

/**
 * cppcheck's own checks. One run takes many files, and all of them get the same
 * arguments, so there is one run for each target and language.
 */
class CppcheckBatches {
  static async run(
    runner: IProcessRunner,
    files: readonly IGeneratedFile[],
  ): Promise<ICheckReport> {
    const batches = new Map<string, IGeneratedFile[]>();
    for (const file of files) {
      const key = `${file.language} ${file.compiler.row.name}`;
      const batch = batches.get(key);
      if (batch === undefined) batches.set(key, [file]);
      else batch.push(file);
    }
    const reports = [...batches.values()].map((batch) =>
      CppcheckBatches.runBatch(runner, batch),
    );
    return CheckReport.join(await Promise.all(reports));
  }

  private static async runBatch(
    runner: IProcessRunner,
    batch: readonly IGeneratedFile[],
  ): Promise<ICheckReport> {
    const { compiler, language } = batch[0]!;
    const { tool, label, args } = LANGUAGES[language];
    const target = TargetMatrix.cellName(compiler.row);
    const failures = await ToolRun.failures(
      runner,
      {
        tool,
        file: `${batch.length} ${label} for ${target}`,
        command: "cppcheck",
        args: [
          ...SHARED_ARGUMENTS,
          ...args,
          ...CFileArguments.hostDataModel(),
          ...CFileArguments.architecture(compiler.toolchain),
          ...batch.map((file) => file.path),
        ],
      },
      (end) => end.stderr || end.stdout || end.message,
    );
    return CheckReport.failed(failures);
  }
}

export default CppcheckBatches;
