import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type TTestMode from "../types/TTestMode";
import LANGUAGE_STANDARDS from "../utils/LANGUAGE_STANDARDS";
import CFileArguments from "./CFileArguments";
import CheckReport from "./CheckReport";
import FileKinds from "./FileKinds";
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
  // intentional (e.g., `bool a = true; if (a) { ... }` in edge-case tests).
  // The opposite-inner one is a negative control's impossible branch, which
  // cppcheck sees once it reads the system headers and parses the function.
  "--suppress=identicalInnerCondition",
  "--suppress=identicalConditionAfterEarlyExit",
  "--suppress=oppositeInnerCondition",
  // Float clamp macros use ternary guards that cppcheck can't reason through
  "--suppress=floatConversionOverflow",
  "--quiet",
];

/** The arguments each language adds, and how the report names the tool. */
const LANGUAGES: Readonly<
  Record<
    TTestMode,
    {
      readonly tool: string;
      readonly name: "c" | "c++";
      readonly args: string[];
    }
  >
> = {
  c: { tool: "cppcheck", name: "c", args: [] },
  cpp: {
    tool: "cppcheck-cpp",
    name: "c++",
    args: [
      // C++ mode gets an additional ODR suppression: manually-written C/C++ test headers
      // (TestConfig.h, comprehensive-cpp.hpp, etc.) define common struct names that
      // create false positive ODR violations with transpiler-generated .test.hpp files.
      // C mode still catches real ODR violations between transpiler-generated .c files.
      "--suppress=ctuOneDefinitionRuleViolation",
      "--language=c++",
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
    const reports = FileKinds.split(files).map((batch) =>
      CppcheckBatches.runBatch(runner, batch),
    );
    return CheckReport.join(await Promise.all(reports));
  }

  private static async runBatch(
    runner: IProcessRunner,
    batch: readonly IGeneratedFile[],
  ): Promise<ICheckReport> {
    const { compiler, language, includeDirs } = batch[0]!;
    const { tool, name, args } = LANGUAGES[language];
    const failures = await ToolRun.failures(runner, {
      tool,
      file: `${batch.length} files, ${FileKinds.nameOf(batch[0]!)}`,
      command: "cppcheck",
      args: [
        ...SHARED_ARGUMENTS,
        `--std=${LANGUAGE_STANDARDS[language]}`,
        ...args,
        ...CFileArguments.hostDataModel(),
        ...CFileArguments.target(compiler.toolchain),
        ...CFileArguments.headers(compiler, name),
        ...includeDirs.flatMap((folder) => ["-I", folder]),
        ...batch.map((file) => file.path),
      ],
    });
    return CheckReport.failed(failures);
  }
}

export default CppcheckBatches;
