import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";

import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import MisraBaseline from "../misra-baseline";
import MISRA_GUARDS from "../misra-guards/MISRA_GUARDS";
import MisraGuards from "../misra-guards/MisraGuards";
import TargetMatrix from "../TargetMatrix";
import type ICheckReport from "../types/ICheckReport";
import type IGeneratedFile from "../types/IGeneratedFile";
import type IProcessRunner from "../types/IProcessRunner";
import type IToolFailure from "../types/IToolFailure";
import CFileArguments from "./CFileArguments";
import CheckReport from "./CheckReport";
import CppcheckInstall from "./CppcheckInstall";
import MisraControl from "./MisraControl";
import MisraKey from "./MisraKey";
import MisraRun from "./MisraRun";

/** What the check needs beside the files. */
interface IMisraCheckOptions {
  /** The corpus's shared include directory. */
  readonly includeDir: string;
  /** Where the clean results are kept. */
  readonly storePath: string;
  /** Analyze every file, whatever is remembered. */
  readonly full: boolean;
}

// Files excluded from MISRA validation (contain valid exceptions or intentional violations)
const MISRA_EXCLUDED_FILES = [
  // uri-exception.test.c tests MISRA Amendment 4 URI exception (://);
  // cppcheck doesn't implement Amendment 4, so it false-positives on Rule 3.1
  "uri-exception.test.c",
];

/** The MISRA check: cppcheck's addon over each C file, and over itself. */
class MisraCheck {
  static async run(
    runner: IProcessRunner,
    files: readonly IGeneratedFile[],
    options: IMisraCheckOptions,
  ): Promise<ICheckReport> {
    // MISRA is C-only; skip files that need C++ compilation
    // Also exclude files testing valid MISRA exceptions
    const toolchains = new Map(
      files
        .filter(
          (file) =>
            file.language === "c" &&
            !MISRA_EXCLUDED_FILES.some((name) => file.path.endsWith(name)),
        )
        .map((file) => [file.path, file.compiler.toolchain]),
    );
    console.log(`Running MISRA on ${toolchains.size} C files...`);
    const argsFor = (file: string, toolchain: IGccToolchain) =>
      MisraCheck.argumentsFor(file, toolchain, options.includeDir);
    // The self checks are about this cppcheck and not about a file, so every run
    // makes them, whatever it skips
    const failures = await Promise.all([
      MisraCheck.rulesTheAddonLacks(),
      MisraControl.run(runner, (file) =>
        argsFor(file, TargetMatrix.hostToolchain()),
      ),
      MisraRun.run(runner, {
        files: [...toolchains.keys()],
        argsFor: (file) => argsFor(file, toolchains.get(file)!),
        storePath: options.storePath,
        sharedKey: MisraKey.shared(),
        full: options.full,
      }),
    ]);
    return CheckReport.failed(failures.flat());
  }

  /** Every argument cppcheck gets for the MISRA analysis of one file. */
  private static argumentsFor(
    file: string,
    toolchain: IGccToolchain,
    includeDir: string,
  ): string[] {
    return MisraBaseline.buildArgs(file, includeDir, [
      ...CFileArguments.hostDataModel(),
      ...CFileArguments.forMisra(file, toolchain),
    ]);
  }

  /**
   * #1610: a `cppcheck` guard in MISRA_GUARDS is only a guard if this cppcheck's
   * addon checks that rule. Which rules it implements varies by version, and
   * the guard registry check runs where cppcheck is not installed, so it is
   * checked here, against the addon this run uses.
   */
  private static rulesTheAddonLacks(): IToolFailure[] {
    const dirs = CppcheckInstall.addonDirs();
    const addon = dirs
      .map((dir) => join(dir, "misra.py"))
      .find((path) => existsSync(path));
    if (addon === undefined) {
      return [
        {
          tool: "MISRA",
          file: "misra.py",
          message: `cppcheck's MISRA addon is in none of ${dirs.join(", ")}, so the rules MISRA_GUARDS relies on cannot be checked`,
        },
      ];
    }
    const source = readFileSync(addon, "utf-8");
    return MisraGuards.addonRules(MISRA_GUARDS)
      .filter(
        (rule) => !source.includes(`def misra_${rule.replace(".", "_")}(`),
      )
      .map((rule) => ({
        tool: "MISRA",
        file: addon,
        message: `MISRA_GUARDS names cppcheck as the guard for Rule ${rule}, and this addon has no check for it`,
      }));
  }
}

export default MisraCheck;
