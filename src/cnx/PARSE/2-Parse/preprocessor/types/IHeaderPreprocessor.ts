import type IPreprocessOptions from "./IPreprocessOptions";
import type IPreprocessResult from "./IPreprocessResult";
import type ICompilerCandidate from "../../../../types/ICompilerCandidate";
import type IUnitRun from "./IUnitRun";
import type IFrameworkCalls from "../../types/IFrameworkCalls";
import type TUnitReading from "../../types/TUnitReading";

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
   * the build's own arguments from its own directory, adding nothing; or
   * why it cannot be read so (ADR-010, E0975): the compiler is not there,
   * fails on it, misses a header it includes, or was stopped at its limit,
   * or `read` says why it can make nothing of the output
   */
  readUnit(
    unit: IUnitRun,
    read: (content: string) => IFrameworkCalls | string,
  ): Promise<TUnitReading>;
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
