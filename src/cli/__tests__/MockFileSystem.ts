/**
 * MockFileSystem
 * In-memory file system implementation for unit testing.
 *
 * Allows tests to set up virtual files and verify write operations
 * without touching the actual file system.
 */

import { dirname, basename } from "node:path";
import type IFileStats from "../../cnx/types/IFileStats";
import IFileSystem from "../../cnx/types/IFileSystem";
import type IFileToWrite from "../../cnx/types/IFileToWrite";
import NodeFileSystem from "../../cnx/PARSE/1-Discover/NodeFileSystem";
import TargetCatalogFile from "../TargetCatalogFile";

/**
 * Mock file system for testing
 */
class MockFileSystem implements IFileSystem {
  /** In-memory file storage: path -> content */
  private readonly files = new Map<string, string>();

  /** In-memory file mtime storage: path -> mtimeMs */
  private readonly fileMtimes = new Map<string, number>();

  /** In-memory directory storage */
  private readonly directories = new Set<string>();

  /** In-memory symlink storage: link path -> target it points at */
  private readonly links = new Map<string, string>();

  /** Track write operations for assertions */
  private writeLog: Array<{ path: string; content: string }> = [];

  /** How many temporary directories were made, which names the next one */
  private temporaryDirectories = 0;

  /** Track mkdir operations for assertions */
  private readonly mkdirLog: Array<{ path: string; recursive?: boolean }> = [];

  /**
   * A filesystem the compiler is installed on. The target catalog is an
   * installation file read through the port (#1653), so a double that lacks it
   * models a broken installation, not an empty project.
   */
  constructor() {
    try {
      const catalog = TargetCatalogFile.locate(NodeFileSystem.instance);
      this.files.set(catalog, NodeFileSystem.instance.readFile(catalog));
    } catch (err) {
      // Name the real cause rather than let "the compiler installation is
      // broken" suggest one (#1826 review).
      throw new Error(
        `MockFileSystem seeds the target catalog from the real disk and could not (${String(err)}). A test that mocks node:fs must keep existsSync and readFileSync real.`,
        { cause: err },
      );
    }
  }

  /**
   * Normalize path by removing trailing slashes (except for root "/")
   */
  private normalizePath(path: string): string {
    if (path === "/") return path;
    // Scanned rather than /\/+$/, which backtracks super-linearly on a long
    // run of '/' (S8786).
    let end = path.length;
    while (end > 0 && path[end - 1] === "/") {
      end -= 1;
    }
    return path.slice(0, end);
  }

  /**
   * Add a virtual file to the mock file system.
   * Also adds parent directories automatically.
   * @param path File path
   * @param content File content
   * @param mtime Optional modification time in milliseconds (defaults to Date.now())
   */
  addFile(path: string, content: string, mtime?: number): this {
    this.files.set(path, content);
    this.fileMtimes.set(path, mtime ?? Date.now());
    // Auto-create parent directories
    let dir = dirname(path);
    while (dir && dir !== "/" && dir !== ".") {
      this.directories.add(dir);
      dir = dirname(dir);
    }
    return this;
  }

  /**
   * Make `path` a symlink to `target`, as Debian's alternatives install
   * `/usr/bin/cc` and `/usr/bin/gcc` pointing at one real compiler. Only
   * `realpath` follows links: `exists`/`readFile` see the link itself, so a
   * test that does not care about links models an installation without them.
   */
  addSymlink(path: string, target: string): this {
    this.links.set(path, target);
    let dir = dirname(path);
    while (dir && dir !== "/" && dir !== ".") {
      this.directories.add(dir);
      dir = dirname(dir);
    }
    return this;
  }

  /**
   * Add a virtual directory to the mock file system.
   * Also adds parent directories automatically.
   */
  addDirectory(path: string): this {
    this.directories.add(path);
    // Auto-create parent directories
    let dir = dirname(path);
    while (dir && dir !== "/" && dir !== ".") {
      this.directories.add(dir);
      dir = dirname(dir);
    }
    return this;
  }

  /**
   * Get the content that was written to a path (for assertions)
   */
  getWrittenContent(path: string): string | undefined {
    const entry = this.writeLog.find((w) => w.path === path);
    return entry?.content;
  }

  /**
   * Get all write operations (for assertions)
   */
  getWriteLog(): ReadonlyArray<{ path: string; content: string }> {
    return this.writeLog;
  }

  /**
   * Get all mkdir operations (for assertions)
   */
  getMkdirLog(): ReadonlyArray<{ path: string; recursive?: boolean }> {
    return this.mkdirLog;
  }

  /**
   * Clear just the write log (for testing multiple runs)
   */
  clearWriteLog(): void {
    this.writeLog = [];
  }

  /**
   * Set/update the modification time for a file (for cache testing)
   */
  setMtime(path: string, mtime: number): void {
    if (this.files.has(path)) {
      this.fileMtimes.set(path, mtime);
    }
  }

  /** A failed call into the system, as Node reports one: with its code */
  private static failed(code: string, message: string): Error {
    return Object.assign(new Error(`${code}: ${message}`), { code });
  }

  // === IFileSystem implementation ===

  readFile(path: string): string {
    const content = this.files.get(path);
    if (content === undefined) {
      throw MockFileSystem.failed(
        "ENOENT",
        `no such file or directory, open '${path}'`,
      );
    }
    return content;
  }

  writeFile(path: string, content: string): void {
    this.files.set(path, content);
    this.writeLog.push({ path, content });
  }

  /** In memory there is no symbolic link, so no file is refused */
  writeFiles(files: readonly IFileToWrite[]): void {
    for (const file of files) {
      this.mkdir(dirname(file.path), { recursive: true });
      this.writeFile(file.path, file.content);
    }
  }

  // A symlink path exists whether or not its target does -- like POSIX,
  // where a dangling link still answers `test -e`... except that POSIX
  // `test -e` follows links; the port's `exists` is the existence of the
  // NAME, which is what `PATH` lookup asks, and what a probe's spawn would
  // ask too.
  exists(path: string): boolean {
    const normalized = this.normalizePath(path);
    return (
      this.files.has(normalized) ||
      this.directories.has(normalized) ||
      this.links.has(normalized)
    );
  }

  isDirectory(path: string): boolean {
    return this.directories.has(this.normalizePath(path));
  }

  isFile(path: string): boolean {
    return this.files.has(this.normalizePath(path));
  }

  /**
   * Every virtual file is executable: the double models no permissions. A
   * link is executable when the file it leads to is, as `access(X_OK)`
   * follows links.
   */
  isExecutable(path: string): boolean {
    try {
      return this.isFile(this.realpath(path));
    } catch {
      return false;
    }
  }

  mkdir(path: string, options?: { recursive?: boolean }): void {
    const normalized = this.normalizePath(path);
    this.directories.add(normalized);
    this.mkdirLog.push({ path: normalized, recursive: options?.recursive });
  }

  unlink(path: string): void {
    const normalized = this.normalizePath(path);
    if (!this.files.delete(normalized)) {
      throw MockFileSystem.failed(
        "ENOENT",
        `no such file or directory, unlink '${path}'`,
      );
    }
    this.fileMtimes.delete(normalized);
  }

  makeTemporaryDirectory(prefix: string): string {
    this.temporaryDirectories += 1;
    const path = `/tmp/${prefix}${this.temporaryDirectories}`;
    this.directories.add(path);
    return path;
  }

  removeDirectory(path: string): void {
    const root = this.normalizePath(path);
    const inside = (entry: string) =>
      entry === root || entry.startsWith(`${root}/`);
    for (const file of [...this.files.keys()].filter(inside)) {
      this.files.delete(file);
      this.fileMtimes.delete(file);
    }
    for (const directory of [...this.directories].filter(inside)) {
      this.directories.delete(directory);
    }
  }

  rename(from: string, to: string): void {
    const source = this.normalizePath(from);
    const content = this.files.get(source);
    if (content === undefined) {
      throw MockFileSystem.failed(
        "ENOENT",
        `no such file or directory, rename '${from}'`,
      );
    }
    this.files.delete(source);
    this.files.set(this.normalizePath(to), content);
  }

  readdir(path: string): string[] {
    const normalized = this.normalizePath(path);
    if (!this.directories.has(normalized)) {
      throw MockFileSystem.failed(
        "ENOENT",
        `no such file or directory, scandir '${path}'`,
      );
    }

    const entries: string[] = [];

    // Find all files in this directory
    for (const filePath of this.files.keys()) {
      if (dirname(filePath) === normalized) {
        entries.push(basename(filePath));
      }
    }

    // Find all immediate subdirectories
    for (const dirPath of this.directories) {
      if (dirname(dirPath) === normalized && dirPath !== normalized) {
        entries.push(basename(dirPath));
      }
    }

    return entries;
  }

  stat(path: string): IFileStats {
    const mtime = this.fileMtimes.get(path);
    if (mtime === undefined) {
      // A folder's times are fixed: the double models no change to one
      if (this.directories.has(this.normalizePath(path))) {
        return { mtimeMs: 0, ctimeMs: 0 };
      }
      throw MockFileSystem.failed(
        "ENOENT",
        `no such file or directory, stat '${path}'`,
      );
    }
    return { mtimeMs: mtime, ctimeMs: mtime };
  }

  /**
   * Follow `addSymlink` links to the real path. Dangling (a link whose
   * end was never added) and loops throw like the real port, so callers
   * that catch get the same shape from both filesystems.
   */
  realpath(path: string): string {
    const visited = new Set<string>();
    let current = this.normalizePath(path);
    while (this.links.has(current)) {
      if (visited.has(current)) {
        throw new Error(
          `ELOOP: too many symbolic links encountered, realpath '${path}'`,
        );
      }
      visited.add(current);
      current = this.normalizePath(this.links.get(current) as string);
    }
    if (this.files.has(current) || this.directories.has(current)) {
      return current;
    }
    throw MockFileSystem.failed(
      "ENOENT",
      `no such file or directory, realpath '${path}'`,
    );
  }
}

export default MockFileSystem;
