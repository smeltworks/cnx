import TargetMatrix from "../TargetMatrix";
import type IGeneratedFile from "../types/IGeneratedFile";
import type TTestMode from "../types/TTestMode";
import GccFacts from "./GccFacts";

/** Each language as `-x` names it, and the standard its files are written to. */
const LANGUAGES: Readonly<
  Record<
    TTestMode,
    { readonly name: "c" | "c++"; readonly standard: `-std=${string}` }
  >
> = {
  c: { name: "c", standard: "-std=c99" },
  cpp: { name: "c++", standard: "-std=c++14" },
};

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
    const { name, standard } = LANGUAGES[file.language];
    return ["-x", name, standard, ...ClangArguments.target(file, name)];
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
      ...GccFacts.headerFolders(toolchain, language).flatMap((folder) => [
        "-idirafter",
        folder,
      ]),
      ...TargetMatrix.cmsisArguments(toolchain),
    ];
  }
}

export default ClangArguments;
