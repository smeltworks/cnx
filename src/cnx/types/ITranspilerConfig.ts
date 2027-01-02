import type IProjectPlaces from "./IProjectPlaces";
import type IConfiguredDatabase from "./IConfiguredDatabase";

/**
 * Configuration for the unified transpiler
 *
 * Combines options from IProjectConfig and ITranspileOptions into a single
 * configuration interface that supports both single-file and multi-file builds.
 */
interface ITranspilerConfig {
  /** Entry point .cnx file to transpile */
  input: string;

  /** Include directories for C/C++ header discovery */
  includeDirs?: string[];

  /**
   * Output directory for generated files. Required: where output goes is the
   * caller's decision, and the class has no default for it (#2086). `""`
   * is the current working directory, as for any relative path.
   */
  outDir: string;

  /**
   * The person running cnx named `outDir`, on the command line. A symbolic
   * link at it is theirs, and output follows it. Missing means the project's
   * files or a default named it: a symbolic link between the project and an
   * output that leads outside the project stops the run (E0984, #2861).
   */
  outDirNamedByUser?: boolean;

  /**
   * Separate output directory for header files. Missing means `outDir`;
   * `""` is the current working directory, as for `outDir` (#2104).
   */
  headerOutDir?: string;

  /** As `outDirNamedByUser`, of `headerOutDir` */
  headerOutDirNamedByUser?: boolean;

  /**
   * #2901: the file the entry's source is written as, when the run names one
   * (`-o main.c`). Missing: it is named after the entry, as every other file
   * is after its source.
   */
  entryOutput?: string;
  /**
   * #2151: where a run of another project, started at `entry`, writes its
   * files. A cnx file of another project is written where that project's own
   * run puts it. Missing: no project's config is read.
   */
  projectPlaces?: (entry: string) => IProjectPlaces;

  /** Preprocessor defines for C/C++ headers */
  defines?: Record<string, string | boolean>;

  /**
   * Issue #211, #1319, #1844: the run's output language. `true` emits C++
   * (`.cpp`/`.hpp`) whatever the headers are. Unset, 1.1 Discover detects it:
   * any C++ header the run includes makes the run C++ (#1428). `false` asks
   * for C, and a C++ header met in such a run is E0507.
   */
  cppRequired?: boolean;

  /** Parse only mode - no code generation */
  parseOnly?: boolean;

  /** ADR-044: When true, generate panic-on-overflow helpers instead of clamp */
  debugMode?: boolean;

  /** ADR-049: the program's target, when its source names none */
  target?: string;

  /**
   * ADR-049: the PlatformIO environment being built. Its board names the
   * target when no pragma or option does; absent, default_envs does.
   */
  pioEnv?: string;

  /** Issue #35: Collect grammar rule coverage during parsing */
  collectGrammarCoverage?: boolean;

  /** Issue #183: Disable symbol caching (default: false = cache enabled) */
  noCache?: boolean;

  /**
   * ADR-010: the compile database the config file names, read in place of
   * the project root's `compile_commands.json`
   */
  compileCommands?: IConfiguredDatabase;
}

export default ITranspilerConfig;
