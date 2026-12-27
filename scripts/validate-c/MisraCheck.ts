import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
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

/** The MISRA check: cppcheck's addon over each generated C file. */
class MisraCheck {
  static async run(
    runner: IProcessRunner,
    files: readonly IGeneratedFile[],
    options: IMisraCheckOptions,
  ): Promise<ICheckReport> {
    // MISRA C has nothing to say about a C++ file
    const details = new Map(
      files
        .filter((file) => file.language === "c")
        .map((file) => [
          file.path,
          {
            toolchain: file.compiler.toolchain,
            headers: [
              ...CFileArguments.headers(file.compiler, "c"),
              ...file.includeDirs.flatMap((folder) => ["-I", folder]),
            ],
          },
        ]),
    );
    console.log(`Running MISRA on ${details.size} C files...`);
    const argsFor = (
      file: string,
      toolchain: IGccToolchain,
      headers: readonly string[],
    ) => MisraCheck.argumentsFor(file, toolchain, headers, options.includeDir);
    return CheckReport.failed([
      ...MisraCheck.rulesTheAddonLacks(),
      ...(await MisraRun.run(runner, {
        files: [...details.keys()],
        argsFor: (file) => {
          const detail = details.get(file)!;
          return argsFor(file, detail.toolchain, detail.headers);
        },
        argsForControl: (file) =>
          argsFor(
            file,
            new TargetMatrix(NodeFileSystem.instance).hostToolchain(),
            [],
          ),
        storePath: options.storePath,
        sharedKey: MisraKey.shared(),
        full: options.full,
      })),
    ]);
  }

  /** Every argument cppcheck gets for the MISRA analysis of one file. */
  private static argumentsFor(
    file: string,
    toolchain: IGccToolchain,
    headers: readonly string[],
    includeDir: string,
  ): string[] {
    return MisraBaseline.buildArgs(file, includeDir, [
      ...CFileArguments.hostDataModel(),
      ...CFileArguments.forMisra(file, toolchain),
      ...headers,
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
