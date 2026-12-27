/**
 * ArgParser
 * Parses command-line arguments using yargs
 */

import yargs, { type Argv } from "yargs";
import { hideBin } from "yargs/helpers";
import ConfigPrinter from "./ConfigPrinter";
import TargetCatalogFile from "./TargetCatalogFile";
import NodeFileSystem from "../cnx/PARSE/1-Discover/NodeFileSystem";
import IParsedArgs from "./types/IParsedArgs";
import CONFIG_FILE_NAMES from "../cnx/types/CONFIG_FILE_NAMES";
import PROJECT_MARKERS from "../cnx/types/PROJECT_MARKERS";

/**
 * Interface for yargs parsed result
 */
interface IYargsResult {
  _: (string | number)[];
  o?: string;
  output?: string;
  "header-out"?: string;
  cpp?: boolean;
  include: string[];
  target?: string;
  "pio-env"?: string;
  D: string[];
  parse: boolean;
  clean: boolean;
  config: boolean;
  verbose: boolean;
  debug: boolean;
  cache: boolean;
  "pio-install": boolean;
  "pio-uninstall": boolean;
  serve: boolean;
}

/** Where yargs prints the help: a console level, or a function to call */
type THelpPrinter = string | ((help: string) => void);

/** The parser's `showHelp`, whose declared overloads take one form each */
type TShowHelp = (print?: THelpPrinter) => Argv;

/** The last part of the help: examples, the targets, and the config file */
function helpEpilogue(): string {
  return `Examples:
  cnx src/main.cnx                          # Entry point (follows includes)
  cnx main.cnx -o build/main.c              # Explicit output path

Target platforms: ${TargetCatalogFile.names(NodeFileSystem.instance).join(", ")}

Config files (JSON; the first non-empty one in the project root is read):
  ${CONFIG_FILE_NAMES.join(", ")}
The project root is the nearest directory, from the entry file up, holding
any of ${PROJECT_MARKERS.join(", ")}. No config above it is read.

Config options:
  cppRequired    Output .cpp (true) or .c (false); unset: detected (boolean)
  noCache        Disable symbol caching (boolean)
  include        Additional include directories (string[])
  output         Output directory for generated files (string)
  headerOut      Separate directory for header files (string)
  target         The program's target, when its source names none (string)
  debugMode      Generate panic-on-overflow helpers (boolean)
  compileCommands  The build's compile_commands.json, from the project root,
                 when it is not at the root (string)`;
}

/**
 * Writes the epilogue when the help is printed, and not on every launch: it
 * lists the targets, so writing it reads the target catalog. yargs takes the
 * text only as a finished string, but prints the help only through the
 * parser's `showHelp`, for `--help` too, so the text is added there.
 */
function writeEpilogueWithHelp(parser: Argv): void {
  const showHelp = parser.showHelp.bind(parser) as TShowHelp;
  parser.showHelp = (print?: THelpPrinter) => {
    parser.epilogue(helpEpilogue());
    return showHelp(print);
  };
}

/**
 * `args` with `--include=<dir>` in the place of each -I flag, which is gcc's,
 * so that yargs finds only what else is wrong. It would read the letters of a
 * directory such as `headers` as options, and print the help for the h. The
 * options end at `--`: what follows is a file, whatever its name begins with.
 */
function withIncludeForGccFlag(args: readonly string[]): string[] {
  const end = args.includes("--") ? args.indexOf("--") : args.length;
  return args.map((arg, index) =>
    index < end && arg.startsWith("-I") ? "--include=<dir>" : arg,
  );
}

/** What to type for gcc's -I flag, which cnx refuses */
function reportGccFlag(): void {
  console.error("Error: Unknown flag '-I...'");
  console.error("  Did you mean: --include <dir>");
  console.error("");
  console.error("Example:");
  console.error("  cnx src/main.cnx --include path/to/headers");
}

/**
 * Configure yargs with all options, to parse `args`. An error it finds is
 * reported after the -I flag, if the user typed one (`hasGccFlag`).
 */
function configureYargs(args: string[], hasGccFlag: boolean) {
  const parser = yargs(args);
  writeEpilogueWithHelp(parser);
  return (
    parser
      .scriptName("cnx")
      .usage(
        `Usage:
  cnx <file.cnx>                            Entry point file (follows includes)
  cnx <file.cnx> -o <output.c>              Single file with explicit output

A safer C for embedded systems development.`,
      )

      // Output options
      .option("o", {
        alias: "output",
        type: "string",
        describe: "Output file or directory (default: same dir as input)",
        requiresArg: true,
      })
      .option("header-out", {
        type: "string",
        describe: "Output directory for header files",
        requiresArg: true,
      })

      // Compilation options
      .option("cpp", {
        type: "boolean",
        // #1844: no default. Unset, 1.1 detects the mode from the headers;
        // --no-cpp asks for C, where a C++ header is E0507.
        describe:
          "Output .cpp instead of .c (for C++ features like Serial). " +
          "Unset: detected from the headers; --no-cpp forces C",
      })
      .option("include", {
        type: "string",
        array: true,
        describe: "Additional include directory (can repeat)",
        requiresArg: true,
        default: [] as string[],
      })
      .option("target", {
        type: "string",
        describe: "The program's target, when its source names none (ADR-049)",
        requiresArg: true,
      })
      .option("pio-env", {
        type: "string",
        describe:
          "PlatformIO environment being built; its board names the target (ADR-049)",
        requiresArg: true,
      })
      .option("D", {
        type: "string",
        array: true,
        describe: "Define preprocessor macro",
        requiresArg: true,
        default: [] as string[],
      })

      // Mode flags
      .option("parse", {
        type: "boolean",
        describe: "Parse only, don't generate code",
        default: false,
      })
      .option("clean", {
        type: "boolean",
        describe: "Delete generated files for all .cnx sources",
        default: false,
      })
      .option("config", {
        type: "boolean",
        describe: "Show effective configuration and exit",
        default: false,
      })

      // Debug/development options
      .option("verbose", {
        type: "boolean",
        describe: "Show include path discovery",
        default: false,
      })
      .option("debug", {
        type: "boolean",
        describe: "Generate panic-on-overflow helpers (ADR-044)",
        default: false,
      })
      .option("cache", {
        type: "boolean",
        describe: "Enable symbol cache (use --no-cache to disable)",
        default: true,
      })

      // PlatformIO integration
      .option("pio-install", {
        type: "boolean",
        describe: "Setup PlatformIO integration",
        default: false,
      })
      .option("pio-uninstall", {
        type: "boolean",
        describe: "Remove PlatformIO integration",
        default: false,
      })

      // Server mode
      .option("serve", {
        type: "boolean",
        describe: "Start JSON-RPC server on stdin/stdout",
        default: false,
      })

      // Version from package.json
      .version("version", "Show version", `cnx v${ConfigPrinter.getVersion()}`)
      .alias("version", "v")

      // Help
      .help("help")
      .alias("help", "h")

      // Strict mode - reject unknown options (but allow positional args)
      .strictOptions()

      // Fail handler for unknown options, and for options without their value
      .fail((msg) => {
        if (hasGccFlag) {
          reportGccFlag();
          console.error("");
        }
        console.error(msg);
        console.error("");
        parser.showHelp();
        process.exit(1);
      })
  );
}

/**
 * Parse command-line arguments using yargs
 */
class ArgParser {
  /**
   * Parse command-line arguments into a structured object
   * @param argv - Command-line arguments (typically process.argv)
   * @returns Parsed arguments object
   */
  static parse(argv: string[]): IParsedArgs {
    const args = hideBin(argv);

    // Show help and exit 0 when no arguments provided
    if (args.length === 0) {
      configureYargs([], false).showHelp("log"); // Output to stdout, not stderr
      process.exit(0);
    }

    const read = withIncludeForGccFlag(args);
    const hasGccFlag = read.some((arg, index) => arg !== args[index]);
    const parsed = configureYargs(read, hasGccFlag).parseSync() as IYargsResult;
    if (hasGccFlag) {
      reportGccFlag();
      process.exit(1);
    }

    // Parse -D defines into a record
    const defines: Record<string, string | boolean> = {};
    for (const define of parsed.D) {
      const eqIndex = define.indexOf("=");
      if (eqIndex > 0) {
        defines[define.slice(0, eqIndex)] = define.slice(eqIndex + 1);
      } else {
        defines[define] = true;
      }
    }

    // Get input files from positional args (everything that isn't an option)
    const inputFiles = parsed._.map(String);

    return {
      inputFiles,
      outputPath: parsed.o ?? "",
      includeDirs: parsed.include,
      defines,
      cppRequired: parsed.cpp,
      target: parsed.target,
      pioEnv: parsed["pio-env"],
      verbose: parsed.verbose,
      noCache: !parsed.cache,
      parseOnly: parsed.parse,
      headerOutDir: parsed["header-out"],
      cleanMode: parsed.clean,
      showConfig: parsed.config,
      pioInstall: parsed["pio-install"],
      pioUninstall: parsed["pio-uninstall"],
      debugMode: parsed.debug,
      serveMode: parsed.serve,
    };
  }
}

export default ArgParser;
