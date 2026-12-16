import type IPreprocessOptions from "./IPreprocessOptions";
import type IPreprocessResult from "./IPreprocessResult";
import type ICompilerCandidate from "../../../../types/ICompilerCandidate";
import type IUnitRun from "./IUnitRun";
import type IFrameworkCalls from "../../types/IFrameworkCalls";

/**
 * #1713: the compiler run 1.2 reads headers with. The host constructs it for
 * the compiler 1.2 chose for the run's target, so 1.2 runs that compiler
 * without holding the filesystem port itself.
 */
interface IHeaderPreprocessor {
  isAvailable(): boolean;

  /** Where the compiler it runs was found, so two of one name are told apart; null when none is */
  compilerPath(): string | null;

  /**
   * Each compiler the run's bare compiler name was found as, when it was
   * found more than once and so none was chosen; else empty
   */
  compilersFound(): readonly ICompilerCandidate[];

  preprocess(
    filePath: string,
    options?: IPreprocessOptions,
  ): Promise<IPreprocessResult>;

  /**
   * ADR-015: what `read` makes of a file the build compiles, preprocessed by
   * the build's own arguments from its own directory, adding nothing; null
   * when it cannot be preprocessed, or `read` makes nothing of it
   */
  readUnit(
    unit: IUnitRun,
    read: (content: string) => IFrameworkCalls | null,
  ): Promise<IFrameworkCalls | null>;
  preprocessString(
    content: string,
    filename: string,
    options?: IPreprocessOptions,
  ): Promise<IPreprocessResult>;

  /**
   * Which of `specs` (`<name>` or `"name"`, as written) the compiler finds
   * nowhere on its include search path; null when it cannot be asked
   */
  missingIncludes(
    specs: readonly string[],
    options?: IPreprocessOptions,
  ): Promise<readonly string[] | null>;
}

export default IHeaderPreprocessor;
