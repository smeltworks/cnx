import { randomBytes } from "node:crypto";
import { rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { basename, join } from "node:path";

import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import ProgramTarget from "../ProgramTarget";
import type IValidationResult from "../types/IValidationResult";
import type TTestMode from "../types/TTestMode";
import CompileCheck from "./CompileCheck";
import GccArguments from "./GccArguments";
import SourceModule from "./SourceModule";

/** The headers that any generated file may include */
const SHARED_HEADERS = join(SourceModule.rootDir, "tests/include");

/** Compiles one file of generated code by itself, for a check of that file. */
class TranslationUnit {
  /** The include folders that a project gives, by the folder of its sources */
  private static readonly projectFolders = new Map<string, readonly string[]>();

  /**
   * Compile ONE translation unit for a target.
   *
   * The target's GCC and architecture flags wrap the language
   * `GccArguments` decides. `-Werror` makes anything the compiler warns
   * about by default fail: a shift past the width of an AVR `int`, or an
   * intrinsic called with no declaration, is a warning and not an error in
   * GCC 13, and each is a real defect. `strict` adds what
   * `// test-no-warnings` asks for, `-O3 -Wall -Wextra`; the optimizer is what
   * lets the middle-end diagnostics fire at all (#1143).
   *
   * @param unit - The .c/.cpp file to compile
   * @param sourceRootDir - The source root of the unit's program: the folder
   *        that every unit's include of its own header is relative to, which
   *        is the ENTRY's folder and the same for every unit of the program
   *        (#1544)
   * @param mode - The language the unit is generated in (#1557)
   * @param toolchain - The target's GCC (`TargetMatrix.toolchainFor`)
   * @param strict - Whether to compile it as `// test-no-warnings` asks
   */
  static compile(
    unit: string,
    sourceRootDir: string,
    mode: TTestMode,
    toolchain: IGccToolchain,
    strict: boolean,
  ): IValidationResult {
    // Nobody reads the object. But ccache, which many developers have before
    // their compilers, cannot keep one that goes to /dev/null, and finds that
    // out by compiling a second time.
    const objectPath = TranslationUnit.objectPath(unit);
    const problems = CompileCheck.problems(
      GccArguments.compiler(toolchain, mode),
      [
        ...GccArguments.compile(toolchain, mode, strict),
        "-c",
        "-o",
        objectPath,
        ...TranslationUnit.includeFlags(sourceRootDir),
        unit,
      ],
    );
    rmSync(objectPath, { force: true });
    if (problems.length === 0) return { valid: true };
    const report = problems
      .map((line) => line.replace(unit + ":", ""))
      .join("\n");
    return { valid: false, message: `${basename(unit)}: ${report}` };
  }

  /**
   * Where a unit's headers are: the shared folder, the source root, and the
   * folders that the project of the source root names.
   *
   * #1544: the source root is the same for every unit of a program, which is
   * why this takes that folder and not the file. A generated file includes its
   * own header by a path from the source root, so `lib/sensors.c` includes
   * `"lib/sensors.h"` in order that two helpers both named `config.cnx` cannot
   * collide on `"config.h"` (#1134).
   *
   * `-Wno-main`, the one warning that is turned off for every unit, goes with
   * them. They are one decision, how a unit of generated code is compiled:
   * #1553 was a compile that spelled its own flags and lacked the source root.
   */
  private static includeFlags(sourceRootDir: string): string[] {
    let projectFolders = TranslationUnit.projectFolders.get(sourceRootDir);
    if (projectFolders === undefined) {
      projectFolders = ProgramTarget.projectIncludeDirs(sourceRootDir);
      TranslationUnit.projectFolders.set(sourceRootDir, projectFolders);
    }
    return [
      "-Wno-main",
      "-I",
      SHARED_HEADERS,
      "-I",
      sourceRootDir,
      ...projectFolders.flatMap((folder) => ["-I", folder]),
    ];
  }

  /** A path of its own in the temp directory for what a compiler writes */
  private static objectPath(unit: string): string {
    const uniqueId = randomBytes(4).toString("hex");
    return join(tmpdir(), `cnx-unit-${basename(unit)}-${uniqueId}`);
  }
}

export default TranslationUnit;
