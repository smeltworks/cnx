import type ICompileCommand from "../1-Discover/types/ICompileCommand";

/**
 * What a preprocessing run leaves out by name: what sets the run's mode,
 * writes a dependency file, or shapes what `-E` prints and nothing a compile
 * reads -- comments kept, line markers left out, macros left unexpanded, a
 * version printed instead
 */
const LEFT_OUT = new Set([
  "-c",
  "-S",
  "-E",
  "-fsyntax-only",
  "-###",
  "-M",
  "-MM",
  "-MD",
  "-MMD",
  "-MP",
  "-MG",
  "-C",
  "-CC",
  "-P",
  "-fdirectives-only",
  "-dumpversion",
  "-dumpfullversion",
  "-dumpmachine",
  "-dumpspecs",
  "--version",
]);

/**
 * What it leaves out by how it starts: a file named in the same argument,
 * diagnostics written to a file, a time trace, a temporary kept, or what
 * prints something else than the file
 */
const LEFT_OUT_PREFIXES = [
  "-o",
  "-MF",
  "-MT",
  "-MQ",
  "-MJ",
  "--serialize-diagnostics=",
  "-save-temps",
  "-fdiagnostics-",
  "-fcrash-diagnostics",
  "-ftime-trace",
  "-print-",
  "--help",
];

/** GCC's `-d` dumps of the macros and includes, `-dM` printing them alone */
const DUMP = /^-d(?:D|I|M|N|U)+$/;

/** What names a file the run writes, or a name only such a file uses, its operand next */
const WITH_OPERAND = new Set([
  "-o",
  "-MF",
  "-MT",
  "-MQ",
  "-MJ",
  "--serialize-diagnostics",
  "-dumpbase",
  "-dumpbase-ext",
  "-dumpdir",
]);

/**
 * ADR-015: a compile command's arguments for preprocessing its file as the
 * build does, run from its directory so each relative path means what it
 * means to the build. Every argument is kept but what sets the run's mode,
 * shapes what it prints, or names a file it writes.
 */
class CompileFlags {
  /**
   * `command`'s arguments, its compiler's aside, for a run that preprocesses
   * its file to standard output; null when one may write a file or change
   * what the run prints and cannot be taken out: a response file, or such an
   * option passed on through `-Wp,` or `-Xpreprocessor`
   */
  static preprocessing(command: ICompileCommand): string[] | null {
    const kept: string[] = [];
    const args = command.arguments;
    for (let index = 1; index < args.length; index++) {
      const arg = args[index];
      if (CompileFlags.hidesWhatItDoes(arg, args[index - 1])) return null;
      if (WITH_OPERAND.has(arg)) index++;
      else if (!CompileFlags.isLeftOut(arg)) kept.push(arg);
    }
    return kept;
  }

  private static isLeftOut(arg: string): boolean {
    return (
      LEFT_OUT.has(arg) ||
      DUMP.test(arg) ||
      LEFT_OUT_PREFIXES.some((prefix) => arg.startsWith(prefix))
    );
  }

  /**
   * True for an argument whose effect is not read from it: a response
   * file's arguments, or an option passed on to the preprocessor that a
   * run would leave out
   */
  private static hidesWhatItDoes(
    arg: string,
    before: string | undefined,
  ): boolean {
    if (arg.startsWith("@")) return true;
    let passed: string[] = [];
    if (arg.startsWith("-Wp,")) passed = arg.slice("-Wp,".length).split(",");
    else if (before === "-Xpreprocessor") passed = [arg];
    return passed.some(
      (option) => WITH_OPERAND.has(option) || CompileFlags.isLeftOut(option),
    );
  }
}

export default CompileFlags;
