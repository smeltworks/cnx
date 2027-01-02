/**
 * ToolchainFolders
 *
 * Walks the folders build tools install compilers into
 * (`ToolchainFolderLayouts`), which a compile database names by a bare name
 * because the tool put that folder on the PATH for its own build. A compiler
 * not on the PATH is looked for here before the run reports that none was
 * found, and a compile database's compiler runs only from one of them or from
 * the PATH (ADR-010). 1.1's: it reads the file system, and `CompilerLocation`
 * asks it.
 */

import { join } from "node:path";
import IFileSystem from "../../types/IFileSystem";
import CodeUnitOrder from "../../utils/CodeUnitOrder";
import ToolchainFolderLayouts from "../../utils/ToolchainFolderLayouts";
import type IToolchainSearch from "../../types/IToolchainSearch";
import type IFolderCompiler from "../../types/IFolderCompiler";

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
    return ToolchainFolders.bins(fs, search)
      .map((bin) => ({ path: join(bin.path, name), tool: bin.tool }))
      .filter((candidate) => fs.isExecutable(candidate.path));
  }

  /** Every build tool's `bin` folder on this machine, in a fixed order */
  static bins(fs: IFileSystem, search: IToolchainSearch): IFolderCompiler[] {
    return ToolchainFolderLayouts.all().flatMap((layout) =>
      ToolchainFolders.expand([layout.root(search)], layout.levels, fs).map(
        (path) => ({ path, tool: layout.tool }),
      ),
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
            ? // In one order on every machine, which E0516 lists its
              // candidates in
              [...fs.readdir(folder)]
                .sort(CodeUnitOrder.compare)
                .map((entry) => join(folder, entry))
            : [join(folder, level)],
        )
        .filter((folder) => fs.isDirectory(folder));
    }
    return reached;
  }
}

export default ToolchainFolders;
