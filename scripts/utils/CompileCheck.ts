import CompilerEnvironment from "./CompilerEnvironment";
import CompilerReport from "./CompilerReport";
import ToolProcess from "./ToolProcess";

/**
 * The `-W` options with which no warning is on that reads comments or
 * indentation. GCC has a hundred others, and gets new ones, so an option that
 * is not here counts as one that turns such a warning on.
 */
const IGNORE_THE_LAYOUT: readonly string[] = [
  "-Werror",
  "-Wzero-as-null-pointer-constant",
];

/** Asks a compiler what it has against a file, for a check of that file. */
class CompileCheck {
  /**
   * The first lines that say what is wrong, or none when the compiler accepts
   * the file. One that was stopped has not accepted it.
   */
  static problems(compiler: string, args: readonly string[]): string[] {
    const run = ToolProcess.run(compiler, args, {
      env: { ...CompilerEnvironment.variables(), ...CompileCheck.ccache(args) },
    });
    return run.status === 0 ? [] : CompilerReport.of(run);
  }

  /**
   * What ccache is told, which many developers have before their compilers. A
   * result that it kept must be what the compiler would say now.
   *
   * In its direct mode ccache asks only whether the headers it knows have
   * changed. It passes a file that a new header breaks by coming before one of
   * them. Without that mode it compares the preprocessed text. That has no
   * comments, and other white space than the file. -Wimplicit-fallthrough and
   * -Wmisleading-indentation read those, so where they may be on, no kept
   * result will do.
   */
  private static ccache(args: readonly string[]): NodeJS.ProcessEnv {
    return args.some(CompileCheck.mayReadTheLayout)
      ? { CCACHE_DISABLE: "1" }
      : { CCACHE_NODIRECT: "1" };
  }

  /** Whether `option` may turn on a warning that reads the file's layout */
  private static mayReadTheLayout(this: void, option: string): boolean {
    return (
      option.startsWith("-W") &&
      !option.startsWith("-Wno-") &&
      !IGNORE_THE_LAYOUT.includes(option)
    );
  }
}

export default CompileCheck;
