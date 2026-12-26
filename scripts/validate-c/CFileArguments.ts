/**
 * The cppcheck arguments one generated C file needs beyond the shared ones.
 */

import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import InterruptMask from "../../src/cnx/TRANSPILE/3-Render/codegen/helpers/InterruptMask";
import IRQ_WRAPPER_GUARDS from "../../src/cnx/utils/constants/IRQ_WRAPPER_GUARDS";
import SourceModule from "../utils/SourceModule";
import ToolProcess from "../utils/ToolProcess";

const CMSIS_DIR = join(SourceModule.rootDir, "vendor/cmsis-core");
const GNU_ATOMIC_BUILTINS = join(
  SourceModule.rootDir,
  "tools/gnu-atomic-builtins.h",
);

class CFileArguments {
  /**
   * The macros that pick the wrappers' ARM arm, read from the guard itself
   * (`IRQ_WRAPPER_GUARDS.armDefines`): the M profile, which that arm's `#if`
   * requires (ADR-050: PRIMASK is M-profile only). They used to be spelled
   * here as `-D__arm__=1` plus the profile -- and once the guard moved to
   * `__ARM_ARCH_PROFILE`, `__arm__` was read by nothing, so the batch asked
   * for an arm it was not selecting.
   */
  static readonly ARM_ARCH: readonly string[] = IRQ_WRAPPER_GUARDS.armDefines;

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
   */
  static hostDataModel(): string[] {
    const macros = execFileSync("gcc", ["-dM", "-E", "-x", "c", "/dev/null"], {
      encoding: "utf-8",
      stdio: "pipe",
      timeout: ToolProcess.TIME_LIMIT,
    });
    return [
      ...macros.matchAll(
        /^#define (__SIZEOF_\w+__|__\w+_WIDTH__|__ATOMIC_\w+) (\d+)$/gm,
      ),
    ].map((match) => `-D${match[1]}=${match[2]}`);
  }

  /** Every argument the MISRA analysis of `file` needs for that file. */
  static forMisra(file: string): string[] {
    return [
      ...CFileArguments.cortex(file),
      ...CFileArguments.interruptMask(file),
      ...CFileArguments.atomicBuiltins(file),
    ];
  }

  /**
   * #1147: the critical-section wrappers have an arm for the compilers that can
   * mask interrupts (ARM, AVR) and `#error` for every other one, the host
   * included. A file with them was generated for a target that can, so it is
   * analyzed on its ARM arm, the way a Cortex file is.
   */
  static interruptMask(file: string): readonly string[] {
    return readFileSync(file, "utf-8").includes(InterruptMask.NO_ARM_ERROR)
      ? CFileArguments.ARM_ARCH
      : [];
  }

  /**
   * #1668: a file generated for a Cortex-M target includes `<cmsis_gcc.h>`.
   * ARM's real header, vendored for the target matrix, declares its intrinsics
   * only for architectures that have them, and this analysis runs on the host.
   * So a Cortex file is analyzed as ARMv7E-M code against ARM's own
   * declarations, which declares every intrinsic generated code calls. It
   * replaced a test stub that declared them for every CPU, and whose presence
   * hid 34 MISRA C:2012 Rule 15.6 violations from cppcheck. Analyzing each file
   * for its own target is #1714.
   */
  private static cortex(file: string): string[] {
    return /#include\s*<cmsis_gcc\.h>/.test(readFileSync(file, "utf-8"))
      ? ["-I", CMSIS_DIR, "-D__ARM_ARCH_7EM__=1", "-D__ARM_FEATURE_LDREX=7"]
      : [];
  }

  /** A file that calls the `__atomic` builtins gets the compiler's declarations. */
  private static atomicBuiltins(file: string): readonly string[] {
    return readFileSync(file, "utf-8").includes("__atomic_")
      ? [`--include=${GNU_ATOMIC_BUILTINS}`]
      : [];
  }
}

export default CFileArguments;
