import type ITargetCompiler from "./ITargetCompiler";
import type TTestMode from "./TTestMode";

/** A generated C or C++ file, and what its analysis depends on. */
interface IGeneratedFile {
  /** Its absolute path. */
  readonly path: string;
  /**
   * What it is written in. Its extension says so: the test runner writes a `.c`
   * file only in a run that is for C (`--no-cpp`).
   */
  readonly language: TTestMode;
  /** The compiler of the target it was generated for. */
  readonly compiler: ITargetCompiler;
  /** The project's own include folders, from its config and compile database. */
  readonly includeDirs: readonly string[];
  /**
   * Where the test runner finds what the file includes: `IWrittenFile.folders`.
   * Only a tool that compiles the file is given them. cppcheck is not: with
   * them it also reads the hand-written headers of `tests/include`, which it
   * does not check.
   */
  readonly folders: readonly string[];
  /**
   * Its fixture is `// test-transpile-only` and `// test-uncompilable`: it
   * cannot compile without destroying what the fixture tests.
   */
  readonly uncompilable: boolean;
}

export default IGeneratedFile;
