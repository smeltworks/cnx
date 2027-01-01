import ToolchainDetector from "../../src/cnx/PARSE/2-Parse/preprocessor/ToolchainDetector";
import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import type ITargetCompiler from "../types/ITargetCompiler";
import ToolProcess from "../utils/ToolProcess";

/**
 * The type of each `<stdint.h>` type a width names: `__INT8_TYPE__` to
 * `__UINT64_TYPE__` for `intN_t` and `uintN_t`, and the `_LEAST` and `_FAST`
 * ones for `int_leastN_t` and `int_fastN_t`. The library declares each from
 * its macro and the compiler has no type of its own for one. It has for the
 * others (`__SIZE_TYPE__`, `__WINT_TYPE__`, `__CHAR32_TYPE__`, ...): the type
 * of a `sizeof`, of a `%lc` argument, of a `U'x'`. A macro does not change
 * that, so clang with GCC's `__WINT_TYPE__` warns that a `wint_t` is not the
 * `wint_t` its format takes.
 */
const WIDTH_NAMED_TYPE_MACRO =
  /^__U?INT(?:_LEAST|_FAST)?(?:8|16|32|64)_TYPE__$/;

/** What compilers answered, by the command line that asked. */
type TAnswers<TAnswer> = Map<string, TAnswer>;

/**
 * What a target's GCC says about itself. It is asked once for a target, since a
 * run has thousands of files and a handful of targets.
 */
class GccFacts {
  private static readonly macros: TAnswers<ReadonlyMap<string, string>> =
    new Map();
  private static readonly folders: TAnswers<readonly string[]> = new Map();

  /** The macros it predefines for C, by name. */
  static predefinedMacros(
    toolchain: IGccToolchain,
  ): ReadonlyMap<string, string> {
    const compiler = `${toolchain.driverPrefix}gcc`;
    const flags = [...toolchain.archFlags, "-dM", "-E", "-x", "c"];
    return GccFacts.once(GccFacts.macros, [compiler, ...flags], () => {
      const printed = ToolProcess.outputOf(compiler, [...flags, "/dev/null"]);
      return new Map(
        [...printed.matchAll(/^#define (\w+) (.*)$/gm)].map((match) => [
          match[1],
          match[2],
        ]),
      );
    });
  }

  /**
   * The C type it gives each `<stdint.h>` type a width names, with the macro
   * that names it, by the macros' names: `__UINT32_TYPE__` is a
   * `long unsigned int` for arm-none-eabi-gcc, and `__INT_FAST8_TYPE__` an
   * `int`.
   */
  static widthNamedTypes(
    toolchain: IGccToolchain,
  ): ReadonlyArray<readonly [macro: string, cType: string]> {
    return [...GccFacts.predefinedMacros(toolchain)]
      .filter(([macro]) => WIDTH_NAMED_TYPE_MACRO.test(macro))
      .sort(([one], [other]) => one.localeCompare(other));
  }

  /**
   * The folders it looks for a header in, in its order.
   *
   * @param language - as its `-x` names it, since C++ has more folders than C
   */
  static headerFolders(
    toolchain: IGccToolchain,
    language: "c" | "c++",
  ): readonly string[] {
    const compiler = `${toolchain.driverPrefix}gcc`;
    const flags = [...toolchain.archFlags, "-x", language];
    return GccFacts.once(GccFacts.folders, [compiler, ...flags], () => {
      const folders = ToolchainDetector.getDefaultIncludePaths({
        name: compiler,
        cc: compiler,
        cxx: compiler,
        cpp: compiler,
        isCrossCompiler: true,
        flags,
      });
      if (folders.length > 0) return folders;
      throw new Error(
        `${[compiler, ...toolchain.archFlags].join(" ")} does not say where its headers are`,
      );
    });
  }

  /**
   * The include arguments for a compiler's own C library. clang gets them for a
   * cross target only (its host search paths are its own); cppcheck gets them
   * for every target, the host included, because it does not add them itself.
   */
  static headerArguments(
    compiler: ITargetCompiler,
    language: "c" | "c++",
    flag: "-I" | "-idirafter",
  ): string[] {
    return GccFacts.headerFolders(compiler.toolchain, language).flatMap(
      (folder) => [flag, folder],
    );
  }

  private static once<TAnswer>(
    answers: TAnswers<TAnswer>,
    commandLine: readonly string[],
    ask: () => TAnswer,
  ): TAnswer {
    const key = commandLine.join(" ");
    const known = answers.get(key);
    if (known !== undefined) return known;
    const answer = ask();
    answers.set(key, answer);
    return answer;
  }
}

export default GccFacts;
