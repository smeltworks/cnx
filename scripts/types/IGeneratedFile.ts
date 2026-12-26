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
  /**
   * Its fixture is `// test-transpile-only`: it cannot compile without
   * destroying what the fixture tests.
   */
  readonly transpileOnly: boolean;
}

export default IGeneratedFile;
