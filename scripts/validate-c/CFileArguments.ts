/**
 * The cppcheck arguments that tell it about the target of a generated C file.
 */

import { readFileSync } from "node:fs";
import { join } from "node:path";

import NodeFileSystem from "../../src/cnx/PARSE/1-Discover/NodeFileSystem";
import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import TargetMatrix from "../TargetMatrix";
import type ITargetCompiler from "../types/ITargetCompiler";
import SourceModule from "../utils/SourceModule";
import GccFacts from "./GccFacts";

const GNU_ATOMIC_BUILTINS = join(
  SourceModule.rootDir,
  "tools/gnu-atomic-builtins.h",
);

/** A width, a size or a memory order, each of them a number. */
const DATA_MODEL_MACRO = /^(?:__SIZEOF_\w+__|__\w+_WIDTH__|__ATOMIC_\w+)$/;

/** GCC names a macro about the architecture after it. */
const ARCHITECTURE_MACRO = /^__(?:ARM|arm|THUMB|thumb|AVR)/;

class CFileArguments {
  private static dataModel: readonly string[] | undefined;

  /**
   * #1713: a header can pick its types from the compiler's data-model macros
   * (`#if __SIZEOF_POINTER__ == 8`), and the transpiler reads it with the
   * target's compiler, which defines them. cppcheck defines none, so it read
   * such a header for a 32-bit model while checking the code against the
   * host's 64-bit one (`uword_t` became `uint32_t`, and `255ULL` a Rule 10.3
   * narrowing). Both passes check the host model (other models are #1714), so
   * they get the host compiler's macros for it.
   *
   * #1147: the memory orders an `__atomic` builtin takes (`__ATOMIC_RELAXED`)
   * are predefined by the compiler too, so they come from the same place.
   *
   * It is worked out once, because the arguments of every file have it, and a
   * `TargetMatrix` parses the whole target catalog.
   */
  static hostDataModel(): readonly string[] {
    CFileArguments.dataModel ??= CFileArguments.defines(
      new TargetMatrix(NodeFileSystem.instance).hostToolchain(),
      (name, value) => DATA_MODEL_MACRO.test(name) && /^\d+$/.test(value),
    );
    return CFileArguments.dataModel;
  }

  /**
   * #1811: what a file's target is, as its own compiler says it, and the folder
   * of ARM's header where the target has one. Generated code and that header
   * pick their arms by these macros (`__AVR__`, `__ARM_ARCH_PROFILE`,
   * `__ARM_FEATURE_LDREX`), and cppcheck defines none of them. The ones a
   * compiler defines for another reason are left out, because the data model is
   * the host's: `__ARM_SIZEOF_WCHAR_T` is a size (#1714).
   */
  static target(toolchain: IGccToolchain): string[] {
    return [
      ...TargetMatrix.cmsisArguments(toolchain),
      ...CFileArguments.defines(
        toolchain,
        (name) => ARCHITECTURE_MACRO.test(name) && !name.includes("SIZEOF"),
      ),
    ];
  }

  /**
   * The compiler's own C library headers for cppcheck, host included. Without
   * these folders cppcheck skips system headers and silently analyzes the code
   * that needs them without their declarations.
   */
  static headers(compiler: ITargetCompiler, language: "c" | "c++"): string[] {
    return GccFacts.headerArguments(compiler, language, "-I");
  }

  /** Every argument the MISRA analysis of `file` needs for that file. */
  static forMisra(file: string, toolchain: IGccToolchain): string[] {
    return [
      ...CFileArguments.target(toolchain),
      ...CFileArguments.atomicBuiltins(file),
    ];
  }

  /** The macros a compiler predefines that `wanted` picks, as `-D` flags. */
  private static defines(
    toolchain: IGccToolchain,
    wanted: (name: string, value: string) => boolean,
  ): string[] {
    return [...GccFacts.predefinedMacros(toolchain)]
      .filter(([name, value]) => wanted(name, value))
      .map(([name, value]) => `-D${name}=${value}`);
  }

  /** A file that calls the `__atomic` builtins gets the compiler's declarations. */
  private static atomicBuiltins(file: string): string[] {
    return readFileSync(file, "utf-8").includes("__atomic_")
      ? [`--include=${GNU_ATOMIC_BUILTINS}`]
      : [];
  }
}

export default CFileArguments;
