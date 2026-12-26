import { join } from "node:path";

import CROSS_COMPILER_VARIABLE from "../../src/cnx/types/CROSS_COMPILER_VARIABLE";
import CompilerEnvironment from "./CompilerEnvironment";
import SourceModule from "./SourceModule";

/**
 * A home folder where nobody installs anything. It is in the project's
 * `.cnx/`, which git ignores. It need not exist: cnx only looks there, and
 * ccache makes the folder that it writes its statistics into.
 */
const OWN_HOME = join(SourceModule.rootDir, ".cnx", "home");

/** With these a developer names a folder or a compiler outside the home folder */
const OF_THE_DEVELOPER: readonly string[] = [
  ...CompilerEnvironment.SEARCHED,
  CROSS_COMPILER_VARIABLE,
  "ARDUINO_DIRECTORIES_DATA",
  "IDF_TOOLS_PATH",
  "LOCALAPPDATA",
  "PLATFORMIO_CORE_DIR",
  "PLATFORMIO_DEFAULT_ENVS",
  "PLATFORMIO_ENV_DEFAULT",
];

/**
 * The environment in which the scripts run the transpiler on the project's
 * own files.
 *
 * cnx searches the home folder for the headers of Arduino libraries, and for
 * the compilers of PlatformIO, the Arduino tools and ESP-IDF. That is right for
 * a developer's program. A fixture must give the same result on every machine,
 * so it gets a home folder that holds none of them.
 *
 * It is for the transpiler alone. A script that launches the CLI keeps the
 * developer's home folder for the compilers that it starts itself, because
 * ccache has its cache and its settings there. The transpiler only
 * preprocesses, and ccache keeps no result of that. A process that has entered
 * this environment compiles in it too, with the ccache of this home folder.
 */
class TranspilerEnvironment {
  /** For a launch of the CLI */
  static variables(): NodeJS.ProcessEnv {
    const variables = { ...process.env };
    TranspilerEnvironment.leaveTheDeveloper(variables);
    // With it, `src/cli/index.ts` takes itself for a module under test and
    // does not start the CLI
    delete variables.VITEST;
    return variables;
  }

  /**
   * For a process that runs the transpiler itself, before it does. All that
   * the process starts afterwards has it too.
   */
  static enter(): void {
    TranspilerEnvironment.leaveTheDeveloper(process.env);
  }

  private static leaveTheDeveloper(variables: NodeJS.ProcessEnv): void {
    variables.HOME = OWN_HOME;
    variables.USERPROFILE = OWN_HOME;
    for (const name of OF_THE_DEVELOPER) delete variables[name];
  }
}

export default TranspilerEnvironment;
