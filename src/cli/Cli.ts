/**
 * Cli
 * Main CLI orchestrator that handles argument parsing, config loading,
 * and dispatching to appropriate commands
 */

import { dirname, resolve } from "node:path";
import NodeFileSystem from "../cnx/PARSE/1-Discover/NodeFileSystem";
import ArgParser from "./ArgParser";
import ConfigLoader from "./ConfigLoader";
import ConfigPrinter from "./ConfigPrinter";
import PlatformIOCommand from "./PlatformIOCommand";
import CleanCommand from "./CleanCommand";
import EffectiveConfig from "./EffectiveConfig";
import ICliResult from "./types/ICliResult";

/**
 * Main CLI orchestrator
 */
class Cli {
  /**
   * Run the CLI
   * @returns CLI result with configuration for Runner if transpilation should run
   */
  static run(): ICliResult {
    // Parse arguments (yargs handles --help and --version automatically)
    const args = ArgParser.parse(process.argv);

    // Early exits for PlatformIO commands
    if (args.pioInstall) {
      PlatformIOCommand.install();
      return { shouldRun: false, exitCode: 0 };
    }

    if (args.pioUninstall) {
      PlatformIOCommand.uninstall();
      return { shouldRun: false, exitCode: 0 };
    }

    // Early exit for serve mode (JSON-RPC server)
    if (args.serveMode) {
      return {
        shouldRun: false,
        exitCode: 0,
        serveMode: true,
        serveDebug: args.verbose,
      };
    }

    // Load config file (searches up from input file directory)
    const configDir =
      args.inputFiles.length > 0
        ? dirname(resolve(args.inputFiles[0]))
        : process.cwd();
    const fileConfig = ConfigLoader.load(configDir);

    // Merge CLI args with file config
    const config = EffectiveConfig.of(args, fileConfig);

    // Handle --config: show effective configuration
    if (args.showConfig) {
      ConfigPrinter.showConfig(config, fileConfig);
      return { shouldRun: false, exitCode: 0 };
    }

    // Validate single entry point
    if (args.inputFiles.length > 1) {
      console.error("Error: Only one entry point file is supported");
      console.error(
        "Other files are discovered automatically via #include directives",
      );
      return { shouldRun: false, exitCode: 1 };
    }

    if (!config.input) {
      console.error("Error: No input file specified");
      console.error("Usage: cnx <file.cnx>");
      return { shouldRun: false, exitCode: 1 };
    }

    const resolvedInput = resolve(config.input);
    if (!NodeFileSystem.instance.exists(resolvedInput)) {
      console.error(`Error: Input not found: ${config.input}`);
      return { shouldRun: false, exitCode: 1 };
    }

    if (NodeFileSystem.instance.isDirectory(resolvedInput)) {
      console.error(
        "Error: Directory input not supported. Specify an entry point file.",
      );
      console.error(`Example: cnx ${config.input}/main.cnx`);
      return { shouldRun: false, exitCode: 1 };
    }

    // Handle --clean: delete generated files
    if (args.cleanMode) {
      const exitCode = CleanCommand.execute(
        config.input,
        config.outputPath,
        config.headerOutDir,
        {
          outDir: config.outputNamedByUser === true,
          headerOutDir: config.headerOutNamedByUser === true,
        },
      );
      return { shouldRun: false, exitCode };
    }

    return { shouldRun: true, exitCode: 0, config };
  }
}

export default Cli;
