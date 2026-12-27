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
import { join } from "node:path";
import type IFileStats from "../../types/IFileStats";
import IFileSystem from "../../types/IFileSystem";

/**
 * Node.js file system implementation
 */
class NodeFileSystem implements IFileSystem {
  readFile(path: string): string {
    return readFileSync(path, "utf-8");
  }

  writeFile(path: string, content: string): void {
    writeFileSync(path, content, "utf-8");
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

  mkdir(path: string, options?: { recursive?: boolean }): void {
    mkdirSync(path, options);
  }

  unlink(path: string): void {
    unlinkSync(path);
  }

  makeTemporaryDirectory(prefix: string): string {
    // mkdtemp creates the directory with mode 0700
    return mkdtempSync(join(tmpdir(), prefix));
  }

  removeDirectory(path: string): void {
    rmSync(path, { recursive: true, force: true });
  }

  rename(from: string, to: string): void {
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
   * Shared singleton instance for use across all modules. Built once, at
   * module load: it holds no state, and #1452 box 4 forbids a reassignable
   * static under a pass root, which the lazy slot it replaced was (#1444).
   */
  static readonly instance = new NodeFileSystem();
}

export default NodeFileSystem;
