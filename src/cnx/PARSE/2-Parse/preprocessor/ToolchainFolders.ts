/**
 * ToolchainFolders
 *
 * Walks the folders build tools install compilers into
 * (`ToolchainFolderLayouts`), which a compile database names by a bare name
 * because the tool put that folder on the PATH for its own build. A compiler
 * not on the PATH is looked for here before the run reports that none was
 * found. Part of the compiler run the host constructs: it reads the file
 * system, which 1.2 does not.
 */

import { join } from "node:path";
import IFileSystem from "../../../types/IFileSystem";
import ToolchainFolderLayouts from "./ToolchainFolderLayouts";
import type IToolchainSearch from "./types/IToolchainSearch";
import type IFolderCompiler from "./types/IFolderCompiler";

class ToolchainFolders {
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
    return ToolchainFolderLayouts.all().flatMap((layout) =>
      ToolchainFolders.expand([layout.root(search)], layout.levels, fs)
        .map((bin) => join(bin, name))
        .filter((candidate) => fs.isExecutable(candidate))
        .map((path) => ({ path, tool: layout.tool })),
    );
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
          level === ToolchainFolderLayouts.ANY
            ? [...fs.readdir(folder)]
                .sort(ToolchainFolders.byCodeUnit)
                .map((entry) => join(folder, entry))
            : [join(folder, level)],
        )
        .filter((folder) => fs.isDirectory(folder));
    }
    return reached;
  }

  /**
   * The order a bare `.sort()` gives, named: by UTF-16 code unit. Not
   * `localeCompare`, which would make the order E0516 lists its candidates
   * in depend on the reader's locale.
   */
  private static byCodeUnit(left: string, right: string): number {
    return Number(left > right) - Number(left < right);
  }
}

export default ToolchainFolders;
