import { isAbsolute, resolve } from "node:path";
import type ICompileCommand from "../1-Discover/types/ICompileCommand";

/** Flags whose operand is a path, attached or the next argument */
const PATH_FLAGS = [
  "-isystem",
  "-iquote",
  "-idirafter",
  "-include",
  "-imacros",
  "-isysroot",
  "-iprefix",
  "-iwithprefixbefore",
  "-iwithprefix",
  "--sysroot",
  "-I",
];

/** Flags whose operand is no path, attached or the next argument */
const VALUE_FLAGS = ["-D", "-U", "-x", "-target", "--target"];

/** Flags that say what the compiler predefines, kept whole */
const KEPT_PREFIXES = [
  "-std=",
  "-m",
  "-f",
  "-O",
  "-ansi",
  "-nostdinc",
  "-undef",
  "-pthread",
];

/**
 * `-f` flags that write files, load code, or change what `-E` writes, none of
 * which preprocessing a file to read it may do
 */
const DROPPED_F_PREFIXES = [
  "-fdump-",
  "-fplugin",
  "-fprofile-",
  "-fcallgraph-info",
  "-fstack-usage",
  "-fsave-optimization-record",
  "-fopt-info",
  "-fdirectives-only",
  "-fpreprocessed",
  "-fsyntax-only",
  "-fworking-directory",
  "-fdiagnostics-",
];

/** Flags that take the next argument, which goes with them */
const DROPPED_WITH_OPERAND = new Set([
  "-o",
  "-MF",
  "-MT",
  "-MQ",
  "-Xlinker",
  "-Xpreprocessor",
  "-Xassembler",
  "-arch",
  "--param",
  "-mllvm",
]);

/**
 * ADR-015: the flags of a compile database's command that decide how its file
 * preprocesses -- include paths, macros, the language and target -- with each
 * path resolved from the command's directory. Nothing that writes a file,
 * names another input, or changes what preprocessing writes is kept.
 */
class CompileFlags {
  static preprocessing(command: ICompileCommand): string[] {
    const args = command.arguments;
    const kept: string[] = [];
    for (let index = 1; index < args.length; index++) {
      const arg = args[index];
      if (DROPPED_WITH_OPERAND.has(arg)) {
        index++;
        continue;
      }
      const taken = CompileFlags.withOperand(args, index, command.directory);
      if (taken !== null) {
        kept.push(...taken.kept);
        index += taken.consumed - 1;
      } else if (CompileFlags.isKept(arg)) {
        kept.push(arg);
      }
    }
    return kept;
  }

  /**
   * A path or value flag at `index`, with its operand attached or as the
   * next argument, and how many arguments it takes; null for any other
   */
  private static withOperand(
    args: readonly string[],
    index: number,
    directory: string,
  ): { kept: string[]; consumed: number } | null {
    const arg = args[index];
    const path = PATH_FLAGS.find((flag) => arg.startsWith(flag));
    const flag = path ?? VALUE_FLAGS.find((value) => arg.startsWith(value));
    if (flag === undefined) return null;
    // A long option's operand follows `=`; a short one's follows directly
    const joiner = flag.startsWith("--") ? "=" : "";
    const attached = arg.slice(
      flag.length + (arg.length > flag.length ? joiner.length : 0),
    );
    const separate = attached === "";
    const operand = separate ? args[index + 1] : attached;
    // A flag that ends the command with no operand is the build's own error
    if (operand === undefined) return { kept: [], consumed: 1 };
    const value =
      path === undefined ? operand : CompileFlags.pathFrom(operand, directory);
    return separate
      ? { kept: [flag, value], consumed: 2 }
      : { kept: [`${flag}${joiner}${value}`], consumed: 1 };
  }

  /** A sysroot-relative path (`=dir`) as written, else resolved from `directory` */
  private static pathFrom(operand: string, directory: string): string {
    if (operand.startsWith("=") || isAbsolute(operand)) return operand;
    return resolve(directory, operand);
  }

  private static isKept(arg: string): boolean {
    if (!KEPT_PREFIXES.some((prefix) => arg.startsWith(prefix))) return false;
    return !DROPPED_F_PREFIXES.some((prefix) => arg.startsWith(prefix));
  }
}

export default CompileFlags;
