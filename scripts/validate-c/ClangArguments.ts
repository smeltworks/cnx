import TargetMatrix from "../TargetMatrix";
import type IGeneratedFile from "../types/IGeneratedFile";
import type TTestMode from "../types/TTestMode";
import LANGUAGE_STANDARDS from "../utils/LANGUAGE_STANDARDS";
import CLANG_ERRORS from "./CLANG_ERRORS";
import GccFacts from "./GccFacts";

/** Each language as `-x` names it. */
const LANGUAGE_NAMES: Readonly<Record<TTestMode, "c" | "c++">> = {
  c: "c",
  cpp: "c++",
};

const ERRORS = [
  ...Object.keys(CLANG_ERRORS).map((name) => `-Werror=${name}`),
  // clang counts this one to `return-type`. It is about a C++ function with C
  // linkage that returns a class, which GCC compiles without a word.
  "-Wno-error=return-type-c-linkage",
];

/**
 * What makes clang read a generated file as the GCC of its target compiles it.
 *
 * The code depends on its target: a Cortex file has ARM's inline assembly, an
 * AVR file has `SREG`, and both have static assertions about their widths. Read
 * for the build machine, such a file is full of errors that it does not have
 * (#1811).
 */
class ClangArguments {
  static of(file: IGeneratedFile): string[] {
    const name = LANGUAGE_NAMES[file.language];
    return [
      "-x",
      name,
      `-std=${LANGUAGE_STANDARDS[file.language]}`,
      ...ERRORS,
      ...ClangArguments.target(file, name),
    ];
  }

  private static target(
    file: IGeneratedFile,
    language: "c" | "c++",
  ): readonly string[] {
    const { row, toolchain } = file.compiler;
    // clang compiles for the build machine unless it is told otherwise
    if (TargetMatrix.cellName(row) === TargetMatrix.HOST) return [];
    return [
      `--target=${row.toolchain_triple}`,
      ...toolchain.archFlags,
      // GCC takes this from the target's ABI, and clang does not
      row.short_enums ? "-fshort-enums" : "-fno-short-enums",
      // The target's C library in place of the build machine's. clang's own
      // headers stay in front of it: they include the library's, and GCC's in
      // their place would use builtins that clang does not have.
      "-nostdlibinc",
      ...GccFacts.headerArguments(file.compiler, language, "-idirafter"),
      ...ClangArguments.widthNamedTypes(file),
      ...TargetMatrix.cmsisArguments(toolchain),
    ];
  }

  /**
   * The C type of each `<stdint.h>` type a width names, as the target's GCC
   * has it. clang has its own for the same target: `uint32_t` is an `unsigned
   * long` for arm-none-eabi-gcc and an `unsigned int` for clang, and
   * `int_fast8_t` an `int` and a `signed char`. Each pair is two types, and a
   * pointer to a function that returns one is not a pointer to a function
   * that returns the other. cnx writes the file for GCC's (ADR-029). clang
   * predefines each macro, so its own goes first.
   */
  private static widthNamedTypes(file: IGeneratedFile): string[] {
    return GccFacts.widthNamedTypes(file.compiler.toolchain).flatMap(
      ([macro, cType]) => [`-U${macro}`, `-D${macro}=${cType}`],
    );
  }
}

export default ClangArguments;
