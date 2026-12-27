import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";
import TargetMatrix from "../TargetMatrix";
import type TTestMode from "../types/TTestMode";
import LANGUAGE_STANDARDS from "./LANGUAGE_STANDARDS";

/** How GCC compiles what cnx generates for a test, for any target. */
class GccArguments {
  static compiler(toolchain: IGccToolchain, mode: TTestMode): string {
    return toolchain.driverPrefix + (mode === "cpp" ? "g++" : "gcc");
  }

  /** All that a file is given which is not generated. */
  static standard(mode: TTestMode): string[] {
    return [`-std=${LANGUAGE_STANDARDS[mode]}`];
  }

  /** @param isStrict - whether the test is `// test-no-warnings` */
  static compile(
    toolchain: IGccToolchain,
    mode: TTestMode,
    isStrict: boolean,
  ): string[] {
    return [
      ...toolchain.archFlags,
      ...(isStrict ? ["-O3"] : []),
      ...GccArguments.standard(mode),
      ...(isStrict ? ["-Wall", "-Wextra"] : []),
      ...GccArguments.nullPointerConstant(toolchain, mode),
      "-Werror",
      ...TargetMatrix.cmsisArguments(toolchain),
    ];
  }

  /**
   * #1610: MISRA C:2012 Rule 11.9 in generated C++ -- a literal `0` used as a
   * null pointer fails the compile, so a generated null cannot regress to `0`
   * or `{0}`. Every C++ cell asks but AVR's: avr-g++ 7.3 misfires on code with
   * no pointer in it (the `}` closing `int main` and `x << 0`): #2327.
   */
  private static nullPointerConstant(
    toolchain: IGccToolchain,
    mode: TTestMode,
  ): string[] {
    return mode === "cpp" && toolchain.driverPrefix !== "avr-"
      ? ["-Wzero-as-null-pointer-constant"]
      : [];
  }
}

export default GccArguments;
