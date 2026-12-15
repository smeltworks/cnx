import type ICompileCommand from "../1-Discover/types/ICompileCommand";

/** What decides a run's mode: preprocessing is asked for by `-E` alone */
const MODES = new Set(["-c", "-S", "-E", "-fsyntax-only", "-###"]);

/** What writes a dependency file beside the run's output */
const DEPENDENCY_OUTPUTS = new Set(["-M", "-MM", "-MD", "-MMD", "-MP", "-MG"]);

/** What names a file the run writes, or a dependency file's target, with its operand */
const WITH_OPERAND = ["-o", "-MF", "-MT", "-MQ"];

/**
 * ADR-015: a compile command's arguments for preprocessing its file as the
 * build does, run from its directory so each relative path means what it
 * means to the build. Every argument is kept but what sets the run's mode or
 * names a file it writes.
 */
class CompileFlags {
  /**
   * `command`'s arguments, its compiler's and its file's aside, for a run
   * that preprocesses it to standard output; null when one may write a file
   * or hide what the run reads: a response file, or a dependency file asked
   * for through `-Wp,` or `-Xpreprocessor`
   */
  static preprocessing(command: ICompileCommand): string[] | null {
    const kept: string[] = [];
    const args = command.arguments;
    for (let index = 1; index < args.length; index++) {
      const arg = args[index];
      if (CompileFlags.hidesWhatItDoes(arg, args[index - 1])) return null;
      const operand = WITH_OPERAND.find((flag) => arg.startsWith(flag));
      if (operand !== undefined) {
        // `-o out` names its file next; `-oout` in the same argument
        if (arg === operand) index++;
        continue;
      }
      if (
        MODES.has(arg) ||
        DEPENDENCY_OUTPUTS.has(arg) ||
        arg.startsWith("-save-temps")
      ) {
        continue;
      }
      kept.push(arg);
    }
    return kept;
  }

  /**
   * True for an argument whose effect is not read from it: a response
   * file's arguments, or a preprocessor option passed on that may write a
   * dependency file
   */
  private static hidesWhatItDoes(
    arg: string,
    before: string | undefined,
  ): boolean {
    if (arg.startsWith("@")) return true;
    if (arg.startsWith("-Wp,")) {
      return arg
        .slice("-Wp,".length)
        .split(",")
        .some((option) => option.startsWith("-M"));
    }
    return before === "-Xpreprocessor" && arg.startsWith("-M");
  }
}

export default CompileFlags;
