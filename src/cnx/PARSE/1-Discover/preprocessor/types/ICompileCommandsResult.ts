import type ICompileCommand from "../../types/ICompileCommand";

/**
 * The compiler's own view, derived from a `compile_commands.json` compilation
 * database: the include search path, preprocessor defines, compiler binary,
 * and plain-char signedness flag.
 */
interface ICompileCommandsResult {
  /** Include search paths (absolute), in first-seen order, de-duplicated. */
  includePaths: string[];
  /** Preprocessor defines: `-D KEY=VAL` -> `VAL`, bare `-D KEY` -> `true`. */
  defines: Record<string, string | boolean>;
  /** The compiler binary (argv[0]) of the entries, or null if none found. */
  compiler: string | null;
  /**
   * The option deciding plain-`char` signedness — `-fsigned-char` or
   * `-funsigned-char`, last write by the `compiler` entry's own commands,
   * each spelling including GCC's negated one normalized to the positive
   * option it selects — or null when those commands set neither and the
   * compiler's own default decides it. A mixed-driver database records each
   * driver's flag separately; only `compiler`'s is returned.
   */
  charFlag: string | null;
  /** Each entry that names a file and a command, in the database's order */
  commands: ICompileCommand[];
}

export default ICompileCommandsResult;
