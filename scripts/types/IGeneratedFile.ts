import type ITargetCompiler from "./ITargetCompiler";
import type TTestMode from "./TTestMode";

/** A generated C or C++ file, and what its analysis depends on. */
interface IGeneratedFile {
  /** Its absolute path. */
  readonly path: string;
  /** What it is written in. A `.c` file can hold C++ (`CppDetection`). */
  readonly language: TTestMode;
  /** The compiler of the target it was generated for. */
  readonly compiler: ITargetCompiler;
  /** Its fixture is `// test-transpile-only`: nobody claims that it compiles. */
  readonly transpileOnly: boolean;
}

export default IGeneratedFile;
