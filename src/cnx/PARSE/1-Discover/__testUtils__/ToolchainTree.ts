import { posix } from "node:path";
import TestFileSystem from "../../../types/__testUtils__/TestFileSystem";
import type IFileSystem from "../../../types/IFileSystem";
import type IToolchainSearch from "../../../types/IToolchainSearch";

/**
 * An in-memory machine of executables and the folders above them, under a
 * home folder the test names, so no case reads this machine's own tool
 * folders
 */
class ToolchainTree {
  static readonly HOME = "/home/user";

  /** A search from `HOME` on Linux, with `variables` set */
  static linux(variables: Record<string, string> = {}): IToolchainSearch {
    return { home: ToolchainTree.HOME, variables, platform: "linux" };
  }

  /**
   * A filesystem holding exactly these executables, and the folders above
   * them: `readdir` lists a folder's children, and is never asked about a
   * file
   */
  static of(...executables: string[]): IFileSystem {
    return ToolchainTree.linked({}, ...executables);
  }

  /**
   * `of(executables)`, each `links` folder a link to another, which
   * `realpath` follows
   */
  static linked(
    links: Record<string, string>,
    ...executables: string[]
  ): IFileSystem {
    const folders = new Map<string, Set<string>>();
    for (const file of executables) {
      let child = file;
      let parent = posix.dirname(child);
      while (child !== parent) {
        const children = folders.get(parent) ?? new Set<string>();
        children.add(posix.basename(child));
        folders.set(parent, children);
        child = parent;
        parent = posix.dirname(child);
      }
    }
    const files = new Set(executables);
    return TestFileSystem.with({
      isDirectory: (path) => folders.has(path),
      isExecutable: (path) => files.has(path),
      exists: (path) => files.has(path) || folders.has(path),
      readdir: (path) => {
        const children = folders.get(path);
        if (children === undefined) throw new Error(`not a folder: ${path}`);
        return [...children];
      },
      realpath: (path) => links[path] ?? path,
    });
  }
}

export default ToolchainTree;
