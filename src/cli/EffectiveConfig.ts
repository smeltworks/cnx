/**
 * EffectiveConfig
 * The configuration of a run: its arguments over its project's config file
 */

import ConfigLoader from "./ConfigLoader";
import PathNormalizer from "./PathNormalizer";
import ICliConfig from "./types/ICliConfig";
import IFileConfig from "./types/IFileConfig";
import IParsedArgs from "./types/IParsedArgs";

/**
 * What a `cnx` run is told. `Cli` asks it for the run it starts,
 * `ServeCommand` for the runs of an editor, and `scripts/ProgramTarget.ts` for
 * the run the test runner would start.
 */
class EffectiveConfig {
  /**
   * Merge a run's arguments with file configuration
   * CLI flags take precedence over config file values
   *
   * @param args - The run's arguments. One that is left out was not given.
   */
  static of(args: Partial<IParsedArgs>, fileConfig: IFileConfig): ICliConfig {
    const rawConfig: ICliConfig = {
      input: args.inputFiles?.[0] ?? "",
      outputPath: args.outputPath || fileConfig.output || "",
      // #2861: who named each output directory, known only here, where the
      // two are merged
      outputNamedByUser: Boolean(args.outputPath),
      headerOutNamedByUser: args.headerOutDir !== undefined,
      // Merge include dirs: config includes come first, CLI includes override/append
      includeDirs: [...(fileConfig.include ?? []), ...(args.includeDirs ?? [])],
      defines: args.defines ?? {},
      verbose: args.verbose ?? false,
      // #1844: `--cpp`/`--no-cpp` wins; otherwise the config's, unset when
      // neither says, so 1.1 detects the mode rather than reading a false.
      cppRequired: args.cppRequired ?? fileConfig.cppRequired,
      noCache: args.noCache || fileConfig.noCache === true,
      parseOnly: args.parseOnly ?? false,
      headerOutDir: args.headerOutDir ?? fileConfig.headerOut,
      target: args.target ?? fileConfig.target,
      compileCommands: ConfigLoader.configuredDatabase(fileConfig),
      pioEnv: args.pioEnv,
      debugMode: args.debugMode || fileConfig.debugMode,
    };

    return PathNormalizer.normalizeConfig(rawConfig);
  }
}

export default EffectiveConfig;
