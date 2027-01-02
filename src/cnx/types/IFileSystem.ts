/**
 * IFileSystem
 * Abstraction over file system operations for testability.
 *
 * This interface allows the Transpiler to be tested with a mock file system
 * instead of requiring actual file I/O during unit tests.
 *
 * Design notes:
 * - Every method is synchronous
 * - Deletion and rename are here because the host routes through the port too
 *   (#1653, carrying #1451 box 3): only `NodeFileSystem` imports `node:fs`
 */

import type IFileStats from "./IFileStats";
import type IFileToWrite from "./IFileToWrite";

interface IFileSystem {
  /**
   * Read a file's contents as UTF-8 string.
   * @throws Error if file doesn't exist or can't be read
   */
  readFile(path: string): string;

  /**
   * Write content to a file, which must be inside `within` (#2861).
   * @throws Error (E0984) if a symbolic link between `within` and the file,
   *   the file itself included, leads outside `within`
   */
  writeFile(path: string, content: string, within: string): void;

  /**
   * Write every file, creating its directory first, or change nothing: each
   * is asked about as `writeFile` asks before the first is written (#2861).
   * @throws Error (E0984) for the first file a symbolic link would take
   *   outside its `within`
   */
  writeFiles(files: readonly IFileToWrite[]): void;

  /**
   * Check if a path exists (file or directory).
   */
  exists(path: string): boolean;

  /**
   * Check if a path is a directory.
   * @returns false if path doesn't exist or is a file
   */
  isDirectory(path: string): boolean;

  /**
   * Check if a path is a file.
   * @returns false if path doesn't exist or is a directory
   */
  isFile(path: string): boolean;

  /**
   * Check if a path is a file this process may execute.
   * @returns false if path doesn't exist, is a directory, or lacks execute permission
   */
  isExecutable(path: string): boolean;

  /**
   * Create a directory inside `within` (and parent directories if recursive
   * is true).
   * @throws Error if a symbolic link between `within` and the directory leads
   *   outside `within` (#2861)
   */
  mkdir(path: string, options: { recursive?: boolean; within: string }): void;

  /**
   * Delete a file inside `within`. A symbolic link at `path` itself is
   * deleted, and what it names is left alone.
   * @throws Error if the file doesn't exist or can't be deleted, or a
   *   symbolic link between `within` and it leads outside `within` (#2861)
   */
  unlink(path: string, within: string): void;

  /**
   * Create a new directory, under the system's directory for temporary files,
   * that only this user can read or write, its name `prefix` and a unique part.
   * @returns Its absolute path
   */
  makeTemporaryDirectory(prefix: string): string;

  /**
   * Delete a directory inside `within` and everything in it; nothing when it
   * is already gone. Throws as `unlink` does (#2861).
   */
  removeDirectory(path: string, within: string): void;

  /**
   * Move a file the caller wrote to a new path inside `within`, in place of
   * any file or symbolic link there.
   * @throws Error if the source doesn't exist or the move fails, or a
   *   symbolic link between `within` and `to` leads outside `within` (#2861)
   */
  rename(from: string, to: string, within: string): void;

  /**
   * Read directory contents.
   * @returns Array of entry names (not full paths)
   * @throws Error if directory doesn't exist or can't be read
   */
  readdir(path: string): string[];

  /**
   * Get file stats (for cache key generation).
   * @throws Error if file doesn't exist or can't be read
   */
  stat(path: string): IFileStats;

  /**
   * Resolve symlinks to get the real path.
   * Optional - if not provided, symlink loop detection is skipped.
   * @returns The resolved real path
   * @throws Error if path doesn't exist
   */
  realpath?(path: string): string;
}

export default IFileSystem;
