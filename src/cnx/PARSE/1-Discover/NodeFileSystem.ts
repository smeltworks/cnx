/**
 * NodeFileSystem
 * Default implementation of IFileSystem using Node.js fs module.
 *
 * This is the production implementation used when no mock is injected.
 */

import {
  accessSync,
  constants,
  readFileSync,
  writeFileSync,
  existsSync,
  lstatSync,
  statSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  realpathSync,
  renameSync,
  rmSync,
  unlinkSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, resolve, sep } from "node:path";
import type IFileStats from "../../types/IFileStats";
import type IFileToWrite from "../../types/IFileToWrite";
import IFileSystem from "../../types/IFileSystem";
import CodedErrorText from "../../utils/CodedErrorText";
import PathWithin from "../../utils/PathWithin";
import invariant from "../../utils/invariant";

/**
 * Node.js file system implementation
 */
class NodeFileSystem implements IFileSystem {
  readFile(path: string): string {
    return readFileSync(path, "utf-8");
  }

  writeFile(path: string, content: string, within: string): void {
    NodeFileSystem.confine(path, within, "followed");
    writeFileSync(path, content, "utf-8");
  }

  writeFiles(files: readonly IFileToWrite[]): void {
    // Every file is asked about before the first is written
    for (const file of files) {
      NodeFileSystem.confine(file.path, file.within, "followed");
    }
    for (const file of files) {
      mkdirSync(dirname(file.path), { recursive: true });
      writeFileSync(file.path, file.content, "utf-8");
    }
  }

  exists(path: string): boolean {
    return existsSync(path);
  }

  isDirectory(path: string): boolean {
    if (!existsSync(path)) {
      return false;
    }
    return statSync(path).isDirectory();
  }

  isFile(path: string): boolean {
    if (!existsSync(path)) {
      return false;
    }
    return statSync(path).isFile();
  }

  isExecutable(path: string): boolean {
    if (!this.isFile(path)) {
      return false;
    }
    try {
      accessSync(path, constants.X_OK);
      return true;
    } catch {
      return false;
    }
  }

  mkdir(path: string, options: { recursive?: boolean; within: string }): void {
    NodeFileSystem.confine(path, options.within, "followed");
    mkdirSync(path, { recursive: options.recursive });
  }

  unlink(path: string, within: string): void {
    NodeFileSystem.confine(path, within, "replaced");
    unlinkSync(path);
  }

  makeTemporaryDirectory(prefix: string): string {
    // mkdtemp creates the directory with mode 0700
    return mkdtempSync(join(tmpdir(), prefix));
  }

  removeDirectory(path: string, within: string): void {
    NodeFileSystem.confine(path, within, "replaced");
    rmSync(path, { recursive: true, force: true });
  }

  rename(from: string, to: string, within: string): void {
    NodeFileSystem.confine(to, within, "replaced");
    renameSync(from, to);
  }

  readdir(path: string): string[] {
    return readdirSync(path);
  }

  stat(path: string): IFileStats {
    const stats = statSync(path);
    return { mtimeMs: stats.mtimeMs, ctimeMs: stats.ctimeMs };
  }

  realpath(path: string): string {
    return realpathSync(path);
  }

  /**
   * #2861: stop a change to `path` that would go through a symbolic link
   * leading outside `within`. Every method above that changes the filesystem
   * asks here first, so no caller can forget to, and this is the one place
   * that words the refusal.
   */
  private static confine(
    path: string,
    within: string,
    last: "followed" | "replaced",
  ): void {
    const link = NodeFileSystem.linkOutOf(path, within, last);
    if (link !== null) {
      throw new Error(
        CodedErrorText.of(
          "E0984",
          `'${path}' is not changed: '${link}' is a symbolic link that leads outside '${within}'`,
        ),
      );
    }
  }

  /**
   * The first symbolic link between `within` and `path` that leads outside
   * `within`, or null. `within` itself is not examined: it is where the run
   * was pointed, however it is reached. A link that stays inside is followed.
   * A link that names nothing is one that leads outside, since what a write
   * through it would create cannot be placed. The last name of `path` is
   * examined when the change follows it (a write), and not when the change
   * replaces it (a deletion, or a move onto it).
   */
  private static linkOutOf(
    path: string,
    within: string,
    last: "followed" | "replaced",
  ): string | null {
    const root = resolve(within);
    const tail = PathWithin.tail(root, path);
    invariant(tail !== null, `'${path}' is inside its tree '${within}'`);
    const names = tail === "" ? [] : tail.split(sep);
    if (last === "replaced") names.pop();
    let current = root;
    for (const name of names) {
      current = join(current, name);
      const stats = lstatSync(current, { throwIfNoEntry: false });
      // Nothing here yet, so nothing below it either
      if (stats === undefined) return null;
      if (
        stats.isSymbolicLink() &&
        !NodeFileSystem.staysInside(current, root)
      ) {
        return current;
      }
    }
    return null;
  }

  /** Whether the symbolic link at `link` names something inside `root` */
  private static staysInside(link: string, root: string): boolean {
    try {
      return PathWithin.tail(realpathSync(root), realpathSync(link)) !== null;
    } catch {
      return false;
    }
  }

  /**
   * Shared singleton instance for use across all modules. Built once, at
   * module load: it holds no state, and #1452 box 4 forbids a reassignable
   * static under a pass root, which the lazy slot it replaced was (#1444).
   */
  static readonly instance = new NodeFileSystem();
}

export default NodeFileSystem;
