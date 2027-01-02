import type IConfiguredDatabase from "../../cnx/types/IConfiguredDatabase";

/**
 * Merged CLI + file configuration for the transpiler
 *
 * This represents the final effective configuration after merging
 * CLI flags with config file settings. CLI flags take precedence.
 */
interface ICliConfig {
  /** Entry point .cnx file to transpile */
  input: string;
  /** Output path (file or directory) */
  outputPath: string;
  /**
   * #2861: the run's arguments named `outputPath`. Not true when the config
   * file did, or nothing did.
   */
  outputNamedByUser?: boolean;
  /** Additional include directories */
  includeDirs: string[];
  /** Preprocessor defines */
  defines: Record<string, string | boolean>;
  /** --verbose flag */
  verbose: boolean;
  /**
   * Force C++ output (true) or C (false). Unset: 1.1 detects it from the
   * headers the run includes (#1844).
   */
  cppRequired?: boolean;
  /** Disable symbol caching */
  noCache: boolean;
  /** Parse only mode */
  parseOnly: boolean;
  /** Separate output directory for headers */
  headerOutDir?: string;
  /** #2861: as `outputNamedByUser`, of `headerOutDir` */
  headerOutNamedByUser?: boolean;
  /** ADR-010: the compile database the config file names */
  compileCommands?: IConfiguredDatabase;
  /** The program's target, when its source names none (ADR-049) */
  target?: string;
  /** The PlatformIO environment being built (ADR-049) */
  pioEnv?: string;
  /** Generate panic-on-overflow helpers */
  debugMode?: boolean;
}

export default ICliConfig;
