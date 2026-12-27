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

/** The home folder's name on Linux and macOS, and on Windows */
const HOME_FOLDER: readonly string[] = ["HOME", "USERPROFILE"];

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

  /**
   * For work that runs a part of the transpiler in a process that then starts
   * compilers, as the harness does. The process has its own environment again
   * when `work` returns, so `work` has to be over by then: it is no promise.
   */
  static within<T>(work: () => T): T {
    const before = { ...process.env };
    TranspilerEnvironment.enter();
    try {
      return work();
    } finally {
      for (const name of [...HOME_FOLDER, ...OF_THE_DEVELOPER]) {
        if (before[name] === undefined) delete process.env[name];
        else process.env[name] = before[name];
      }
    }
  }

  private static leaveTheDeveloper(variables: NodeJS.ProcessEnv): void {
    for (const name of HOME_FOLDER) variables[name] = OWN_HOME;
    for (const name of OF_THE_DEVELOPER) delete variables[name];
  }
}

export default TranspilerEnvironment;
