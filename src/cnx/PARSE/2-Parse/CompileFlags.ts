import type ICompileCommand from "../1-Discover/types/ICompileCommand";

/**
 * What a preprocessing run leaves out by name: what sets the run's mode,
 * writes a dependency file, or shapes what `-E` prints and nothing a compile
 * reads -- comments kept, line markers left out, macros left unexpanded, a
 * version or help printed instead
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
  "-fhelp",
  "-fversion",
]);

/**
 * What it leaves out by how it starts: a file named in the same argument,
 * diagnostics or a dump written to a file, a time trace, a temporary kept,
 * what prints something else than the file, or what only the linker reads
 */
const LEFT_OUT_PREFIXES = [
  "-o",
  "-MF",
  "-MT",
  "-MQ",
  "-MJ",
  "-save-temps",
  "-fdiagnostics-",
  "-fcrash-diagnostics",
  "-fdump-",
  "-ftime-trace",
  "-print-",
  "-L",
  "-l",
];

/** GCC's `-d` dumps of the macros and includes, `-dM` printing them alone */
const DUMP = /^-d(?:D|I|M|N|U)+$/;

/** What names a file the run writes, or a name only such a file uses, its operand next */
const LEFT_OUT_WITH_OPERAND = new Set([
  "-o",
  "-MF",
  "-MT",
  "-MQ",
  "-MJ",
  "-dumpbase",
  "-dumpbase-ext",
  "-dumpdir",
]);

/**
 * What runs or loads a program of the build's choosing: another
 * directory's compiler passes (`-B`), a wrapper, a specs file, a plugin,
 * a module mapper, an option handed past the driver (`-Xclang`, `-mllvm`),
 * another toolchain. A file whose command holds one is not read.
 */
const RUNS_ANOTHER = [
  "-B",
  "-wrapper",
  "-specs",
  "-fplugin",
  "-fpass-plugin",
  "-iplugindir",
  "-fmodule",
  "-Xclang",
  "-mllvm",
  "-ccc-",
  "-gcc-toolchain",
  "-no-integrated-cpp",
  "-load",
];

/**
 * What a run keeps by name: the language's dialect, the search for headers,
 * threads, which predefine macros, and what only reports on the run
 */
const KEPT = new Set([
  "-ansi",
  "-w",
  "-pedantic",
  "-pedantic-errors",
  "-pthread",
  "-undef",
  "-nostdinc",
  "-nostdinc++",
  "-nostdlibinc",
  "-trigraphs",
  "-traditional-cpp",
  "-pipe",
  "-v",
  "-H",
]);

/**
 * What it keeps by how it starts: where headers are found, which macros
 * are defined, the language and its standard, and the target,
 * optimization, debugging, warning and code options, which set the macros
 * a file's `#if`s read. A long option is kept only by its whole name: GCC
 * takes any unambiguous abbreviation of one (`--write-dep` writes a
 * dependency file), so no list of the ones to leave out is whole.
 */
const KEPT_PREFIXES = [
  "-I",
  "-D",
  "-U",
  "-isystem",
  "-iquote",
  "-idirafter",
  "-iprefix",
  "-iwithprefix",
  "-isysroot",
  "-imultilib",
  "-imultiarch",
  "-include",
  "-imacros",
  "-std=",
  "-stdlib=",
  "-x",
  "-O",
  "-g",
  "-W",
  "-m",
  "-f",
  "-target",
  "--sysroot",
  "--target=",
  "--param",
];

/** What it keeps with its operand when that operand is the next argument */
const KEPT_WITH_OPERAND = new Set([
  "-I",
  "-D",
  "-U",
  "-isystem",
  "-iquote",
  "-idirafter",
  "-iprefix",
  "-iwithprefix",
  "-iwithprefixbefore",
  "-isysroot",
  "-imultilib",
  "-imultiarch",
  "-include",
  "-imacros",
  "-x",
  "-target",
  "--sysroot",
  "--param",
  "-Xpreprocessor",
]);

/** What a run does with one argument */
type TFlagUse = "kept" | "left out" | "not read";

/**
 * ADR-015: a compile command's arguments for preprocessing its file as the
 * build does, run from its directory so each relative path means what it
 * means to the build. What is known to shape what `-E` prints is kept, and
 * what is known not to, or only to write a file, is left out. Anything else
 * may run a program the build names, or write a file, so the file is then
 * not read.
 */
class CompileFlags {
  /**
   * `command`'s arguments, its compiler's aside, for a run that preprocesses
   * its file to standard output; null when one is not known to be safe to
   * run or to take out: one that may run another program, a response file,
   * an option this does not know, or such an option passed on through
   * `-Wp,` or `-Xpreprocessor`
   */
  static preprocessing(command: ICompileCommand): string[] | null {
    const kept: string[] = [];
    const args = command.arguments;
    for (let index = 1; index < args.length; index++) {
      const arg = args[index];
      const use = CompileFlags.useOf(arg);
      if (use === "not read") return null;
      if (LEFT_OUT_WITH_OPERAND.has(arg)) index++;
      if (use === "left out") continue;
      kept.push(arg);
      if (!KEPT_WITH_OPERAND.has(arg)) continue;
      const operand = args[index + 1];
      const passed = arg !== "-Xpreprocessor" || CompileFlags.passable(operand);
      if (operand === undefined || !passed) return null;
      kept.push(operand);
      index++;
    }
    return kept;
  }

  /** What a run does with `arg`, a whole argument of the compiler's */
  private static useOf(arg: string): TFlagUse {
    // A response file's arguments are not read from it
    if (arg === "" || arg.startsWith("@")) return "not read";
    if (!arg.startsWith("-")) return "kept";
    if (LEFT_OUT.has(arg) || DUMP.test(arg) || LEFT_OUT_WITH_OPERAND.has(arg)) {
      return "left out";
    }
    if (RUNS_ANOTHER.some((prefix) => arg.startsWith(prefix))) {
      return "not read";
    }
    if (arg.startsWith("-Wp,")) {
      return CompileFlags.passable(arg.slice("-Wp,".length))
        ? "kept"
        : "not read";
    }
    if (LEFT_OUT_PREFIXES.some((prefix) => arg.startsWith(prefix))) {
      return "left out";
    }
    if (KEPT.has(arg) || KEPT_WITH_OPERAND.has(arg)) return "kept";
    return KEPT_PREFIXES.some((prefix) => arg.startsWith(prefix))
      ? "kept"
      : "not read";
  }

  /**
   * Whether `options`, handed on to the preprocessor comma-separated as
   * `-Wp,` takes them, may be: each one a run keeps, or the operand of the
   * one before it, since none can be taken out of the list
   */
  private static passable(options: string | undefined): boolean {
    if (options === undefined) return false;
    const passed = options.split(",");
    return passed.every(
      (option, index) =>
        CompileFlags.useOf(option) === "kept" ||
        (index > 0 && KEPT_WITH_OPERAND.has(passed[index - 1])),
    );
  }
}

export default CompileFlags;
