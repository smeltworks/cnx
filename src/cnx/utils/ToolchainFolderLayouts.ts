/**
 * ToolchainFolderLayouts
 *
 * Where build tools install compilers, as layouts only: PlatformIO's
 * `~/.platformio/packages/<package>/bin`, the Arduino tools'
 * `packages/<vendor>/tools/<tool>/<version>/bin`, and ESP-IDF's
 * `~/.espressif/tools/<tool>/<version>/<tool>/bin`. Reading no file, it is
 * what a message may name; `ToolchainFolders` walks them, as part of the
 * compiler run the host constructs.
 */

import { homedir } from "node:os";
import { join } from "node:path";
import type IToolchainSearch from "../types/IToolchainSearch";
import type IToolchainLayout from "../types/IToolchainLayout";

/** Any one folder at this level of a layout */
const ANY = "*";

/** One build tool's folder, and the levels from it to each `bin` */
const LAYOUTS: readonly IToolchainLayout[] = [
  {
    tool: "PlatformIO",
    root: (search) =>
      search.variables.PLATFORMIO_CORE_DIR ?? join(search.home, ".platformio"),
    levels: ["packages", ANY, "bin"],
    database: "pio run -t compiledb",
  },
  {
    tool: "Arduino",
    root: (search) => ToolchainFolderLayouts.arduinoData(search),
    levels: ["packages", ANY, "tools", ANY, ANY, "bin"],
  },
  {
    tool: "ESP-IDF",
    root: (search) =>
      search.variables.IDF_TOOLS_PATH ?? join(search.home, ".espressif"),
    levels: ["tools", ANY, ANY, ANY, "bin"],
  },
];

class ToolchainFolderLayouts {
  /** Stands for any one folder at a level of a layout */
  static readonly ANY = ANY;

  /** Every build tool's layout, in the order its folders are searched */
  static all(): readonly IToolchainLayout[] {
    return LAYOUTS;
  }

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
}

export default ToolchainFolderLayouts;
