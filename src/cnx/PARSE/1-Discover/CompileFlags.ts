import type TPreprocessingFlags from "./types/TPreprocessingFlags";
import type ICompileCommand from "./types/ICompileCommand";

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
  "-fdeps-",
  "-fproc-stat-report",
  "-fsave-optimization-record",
  "-ftime-trace",
  "-print-",
  "-L",
  "-l",
];

/** GCC's `-d` dumps of the macros and includes, `-dM` printing them alone */
const DUMP = /^-d(?:D|I|M|N|U)+$/;

/**
 * The debugging options, which set no macro, and with which `-g3` makes
 * `-E` print the macros' definitions as well
 */
const DEBUG =
  /^-g(?:[0-3]|gdb[0-3]?|dwarf(?:-[2-5])?|z(?:=[a-z]+)?|split-dwarf|(?:no-)?column-info|line-tables-only|(?:no-)?record-gcc-switches|strict-dwarf|pubnames)?$/;

/** The optimization levels, which set `__OPTIMIZE__` and its kin */
const OPTIMIZATION = /^-O(?:[0-3sgz]|fast)?$/;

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
 * What runs or loads a program of the build's choosing, or writes into a
 * directory it names: another directory's compiler passes (`-B`), a
 * wrapper, a specs file, a plugin, modules and their mapper, an option
 * handed past the driver (`-Xclang`, `-mllvm`), another toolchain, a
 * second compilation (`-fcompare-debug`), clang's module dependency
 * directory. A file whose command holds one is not read.
 */
const NOT_READ = [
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
  "-fcompare-debug",
  "-module",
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
 * are defined, the language and its standard, and the target, warning and
 * code options, which set the macros a file's `#if`s read. A long option
 * is kept only by its whole name: GCC takes any unambiguous abbreviation
 * of one (`--write-dep` writes a dependency file), so no list of the ones
 * to leave out is whole.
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
  "-W",
  "-m",
  "-f",
  "-target",
  "--sysroot",
  "--target=",
  "--param",
];

/**
 * The code options that take a value which it keeps, each named without
 * its `-f`: the ones that set a macro, the language, or what `__FILE__`
 * spells. Any other code option with a value may name a file to write
 * (`-fdeps-file=`, `-fdump-go-spec=`), so it leaves the file unread.
 */
const VALUE_OPTIONS = new Set([
  "abi-version",
  "aligned-new",
  "cf-protection",
  "constexpr-depth",
  "constexpr-loop-limit",
  "constexpr-ops-limit",
  "constexpr-steps",
  "debug-prefix-map",
  "excess-precision",
  "exec-charset",
  "file-prefix-map",
  "gnuc-version",
  "input-charset",
  "macro-prefix-map",
  "max-errors",
  "message-length",
  "ms-compatibility-version",
  "no-sanitize",
  "pack-struct",
  "permitted-flt-eval-methods",
  "sanitize",
  "strong-eval-order",
  "tabstop",
  "template-depth",
  "trivial-auto-var-init",
  "visibility",
  "wide-exec-charset",
]);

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
   * its file to standard output; or the first that is not known to be safe
   * to run or to take out: one that may run another program, a response
   * file, an option this does not know, an option missing its operand, or
   * such an option passed on through `-Wp,` or `-Xpreprocessor`
   */
  static preprocessing(command: ICompileCommand): TPreprocessingFlags {
    const kept: string[] = [];
    const args = command.arguments;
    let index = 1;
    while (index < args.length) {
      const arg = args[index];
      const use = CompileFlags.useOf(arg);
      if (use === "not read") return { kind: "refused", argument: arg };
      // An option left out with an operand leaves its operand out too
      if (use === "left out") {
        index += LEFT_OUT_WITH_OPERAND.has(arg) ? 2 : 1;
        continue;
      }
      kept.push(arg);
      index++;
      if (!KEPT_WITH_OPERAND.has(arg)) continue;
      const operand = args[index];
      if (operand === undefined) return { kind: "refused", argument: arg };
      if (arg === "-Xpreprocessor" && !CompileFlags.passableAlone(operand)) {
        return { kind: "refused", argument: `${arg} ${operand}` };
      }
      kept.push(operand);
      index++;
    }
    return { kind: "kept", args: kept };
  }

  /** What a run does with `arg`, a whole argument of the compiler's */
  private static useOf(arg: string): TFlagUse {
    // A response file's arguments are not read from it
    if (arg === "" || arg.startsWith("@")) return "not read";
    if (!arg.startsWith("-")) return "kept";
    if (NOT_READ.some((prefix) => arg.startsWith(prefix))) return "not read";
    if (CompileFlags.isLeftOut(arg)) return "left out";
    if (arg.startsWith("-Wp,")) {
      return CompileFlags.passableList(arg.slice("-Wp,".length))
        ? "kept"
        : "not read";
    }
    return CompileFlags.isKept(arg) ? "kept" : "not read";
  }

  /** Whether a run leaves `arg` out */
  private static isLeftOut(arg: string): boolean {
    return (
      LEFT_OUT.has(arg) ||
      LEFT_OUT_WITH_OPERAND.has(arg) ||
      DUMP.test(arg) ||
      DEBUG.test(arg) ||
      LEFT_OUT_PREFIXES.some((prefix) => arg.startsWith(prefix))
    );
  }

  /** Whether a run keeps `arg`, which it does not leave out */
  private static isKept(arg: string): boolean {
    if (KEPT.has(arg) || KEPT_WITH_OPERAND.has(arg) || OPTIMIZATION.test(arg)) {
      return true;
    }
    const value = arg.indexOf("=");
    if (arg.startsWith("-f") && value > 0) {
      return VALUE_OPTIONS.has(arg.slice("-f".length, value));
    }
    return KEPT_PREFIXES.some((prefix) => arg.startsWith(prefix));
  }

  /**
   * Whether `option`, handed on to the preprocessor alone as
   * `-Xpreprocessor` does, may be: an option a run keeps, with any operand
   * in the same argument, since the preprocessor would take its next
   * argument for one
   */
  private static passableAlone(option: string | undefined): boolean {
    return (
      option?.startsWith("-") === true &&
      !KEPT_WITH_OPERAND.has(option) &&
      CompileFlags.useOf(option) === "kept"
    );
  }

  /**
   * Whether `options`, handed on to the preprocessor comma-separated as
   * `-Wp,` hands them, may be: read in order as the preprocessor reads
   * them, each an option a run keeps, one that takes an operand followed by
   * it. An operand that starts with `-` is not taken for one, since none
   * can be taken out of the list.
   */
  private static passableList(options: string): boolean {
    const passed = options.split(",");
    let index = 0;
    while (index < passed.length) {
      const option = passed[index];
      index++;
      if (option !== "-Xpreprocessor" && KEPT_WITH_OPERAND.has(option)) {
        const operand = passed[index];
        if (operand === undefined || operand.startsWith("-")) return false;
        index++;
      } else if (!CompileFlags.passableAlone(option)) {
        return false;
      }
    }
    return true;
  }
}

export default CompileFlags;
