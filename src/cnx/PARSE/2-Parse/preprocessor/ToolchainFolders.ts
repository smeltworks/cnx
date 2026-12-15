/**
 * ToolchainFolders
 *
 * The folders build tools install compilers into, which a compile database
 * names by a bare name because the tool put that folder on the PATH for its
 * own build: PlatformIO's `~/.platformio/packages/<package>/bin`, the Arduino
 * tools' `packages/<vendor>/tools/<tool>/<version>/bin`, and ESP-IDF's
 * `~/.espressif/tools/<tool>/<version>/<tool>/bin`. A compiler not on the
 * PATH is looked for here before the run reports that none was found.
 */

import { homedir } from "node:os";
import { join } from "node:path";
import IFileSystem from "../../../types/IFileSystem";
import type IToolchainSearch from "./types/IToolchainSearch";
import type IFolderCompiler from "./types/IFolderCompiler";

/** Any one folder at this level of a layout */
const ANY = "*";

/** One build tool's folder, and the levels from it to each `bin` */
const LAYOUTS: ReadonlyArray<{
  readonly tool: string;
  readonly root: (search: IToolchainSearch) => string;
  readonly levels: readonly string[];
  /** The command that writes a compile database where cnx reads one, if any */
  readonly database?: string;
}> = [
  {
    tool: "PlatformIO",
    root: (search) =>
      search.variables.PLATFORMIO_CORE_DIR ?? join(search.home, ".platformio"),
    levels: ["packages", ANY, "bin"],
    database: "pio run -t compiledb",
  },
  {
    tool: "Arduino",
    root: (search) => ToolchainFolders.arduinoData(search),
    levels: ["packages", ANY, "tools", ANY, ANY, "bin"],
  },
  {
    tool: "ESP-IDF",
    root: (search) =>
      search.variables.IDF_TOOLS_PATH ?? join(search.home, ".espressif"),
    levels: ["tools", ANY, ANY, ANY, "bin"],
  },
];

class ToolchainFolders {
  /** This machine's home folder, variables and platform */
  static current(): IToolchainSearch {
    return {
      home: homedir(),
      variables: process.env,
      platform: process.platform,
    };
  }

  /** How a message names the folders searched */
  static described(): string {
    const tools = LAYOUTS.map((layout) => `${layout.tool}'s`);
    return `${tools.slice(0, -1).join(", ")} or ${tools.at(-1)} toolchain folders`;
  }

  /**
   * The command that writes `tool`'s compile database at the project root,
   * where cnx reads one, or null where the tool writes it elsewhere
   */
  static databaseCommand(tool: string): string | null {
    return LAYOUTS.find((layout) => layout.tool === tool)?.database ?? null;
  }

  /**
   * Every executable `name` in a build tool's `bin` folder, in a fixed order.
   * `name` is only ever joined to a folder the walk found (#1827), and the
   * walk asks whether a path is a folder before it lists one.
   */
  static find(
    name: string,
    fs: IFileSystem,
    search: IToolchainSearch,
  ): IFolderCompiler[] {
    return LAYOUTS.flatMap((layout) =>
      ToolchainFolders.expand([layout.root(search)], layout.levels, fs)
        .map((bin) => join(bin, name))
        .filter((candidate) => fs.isExecutable(candidate))
        .map((path) => ({ path, tool: layout.tool })),
    );
  }

  /**
   * Where the Arduino tools keep their data: the variable arduino-cli reads,
   * else each platform's default
   */
  static arduinoData(search: IToolchainSearch): string {
    const configured = search.variables.ARDUINO_DIRECTORIES_DATA;
    if (configured !== undefined) return configured;
    if (search.platform === "darwin") {
      return join(search.home, "Library", "Arduino15");
    }
    if (search.platform === "win32") {
      const local =
        search.variables.LOCALAPPDATA ?? join(search.home, "AppData", "Local");
      return join(local, "Arduino15");
    }
    return join(search.home, ".arduino15");
  }

  /** The folders `levels` reach from `folders`, `*` standing for each one listed */
  private static expand(
    folders: readonly string[],
    levels: readonly string[],
    fs: IFileSystem,
  ): string[] {
    let reached = folders.filter((folder) => fs.isDirectory(folder));
    for (const level of levels) {
      reached = reached
        .flatMap((folder) =>
          level === ANY
            ? [...fs.readdir(folder)].sort().map((entry) => join(folder, entry))
            : [join(folder, level)],
        )
        .filter((folder) => fs.isDirectory(folder));
    }
    return reached;
  }
}

export default ToolchainFolders;
