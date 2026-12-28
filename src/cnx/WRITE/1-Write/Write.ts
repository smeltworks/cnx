import { dirname } from "node:path";

import IFileSystem from "../../types/IFileSystem";
import type ICacheWriter from "../../PARSE/2-Parse/preprocessor/types/ICacheWriter";
import type ICompilerRunWriter from "../../PARSE/2-Parse/preprocessor/types/ICompilerRunWriter";
import type IRenderedOutput from "../../TRANSPILE/3-Render/types/IRenderedOutput";

/**
 * 3.1 Write: the only module that changes the filesystem (#1653, carrying
 * #1451 box 1).
 *
 * Every file written, directory created, file deleted and file moved goes
 * through here -- the compiler run's own files too, its dependency list and
 * the empty files for a header's missing includes (`compilerRunWriter`) -- and
 * through the port the host injected. Reads go through the
 * port directly, since reading changes nothing. A path is decided before it
 * arrives: naming an output never creates its directory, and writing it does.
 * `write-confined-to-3-1.test.ts` holds that no other module calls the port's
 * mutating methods.
 */
class Write {
  /** 3.1's entry: every file 2.3 rendered, written where 1.1 named it (#1991) */
  static outputs(fs: IFileSystem, outputs: readonly IRenderedOutput[]): void {
    for (const output of outputs) {
      Write.file(fs, output.path, output.content);
    }
  }

  /** Write `content` to `path`, creating its directory first. */
  static file(fs: IFileSystem, path: string, content: string): void {
    Write.directory(fs, dirname(path));
    fs.writeFile(path, content);
  }

  /**
   * Create `path` and its parents. A recursive `mkdir` is a no-op on a
   * directory that exists, so 3.1 asks the filesystem nothing first (#1991).
   */
  static directory(fs: IFileSystem, path: string): void {
    fs.mkdir(path, { recursive: true });
  }

  /** Delete the file at `path`. */
  static remove(fs: IFileSystem, path: string): void {
    fs.unlink(path);
  }

  /**
   * A new directory under the system's temporary one, named from `prefix`,
   * that only this user can read or write.
   */
  static temporaryDirectory(fs: IFileSystem, prefix: string): string {
    return fs.makeTemporaryDirectory(prefix);
  }

  /** Delete the directory at `path` and everything in it. */
  static removeDirectory(fs: IFileSystem, path: string): void {
    fs.removeDirectory(path);
  }

  /** How the compiler run in 1.2 makes the files of its own (#2602) */
  static compilerRunWriter(fs: IFileSystem): ICompilerRunWriter {
    return {
      temporaryDirectory: (prefix) => Write.temporaryDirectory(fs, prefix),
      directory: (path) => Write.directory(fs, path),
      file: (path, content) => Write.file(fs, path, content),
      deleteDirectory: (path) => Write.removeDirectory(fs, path),
    };
  }

  /** How 1.2's cache of compiler runs changes its files (#1443) */
  static cacheWriter(fs: IFileSystem): ICacheWriter {
    return {
      file: (path, content) => Write.file(fs, path, content),
      remove: (path) => Write.remove(fs, path),
      move: (from, to) => Write.move(fs, from, to),
    };
  }

  /** Move the file at `from` to `to`, creating `to`'s directory first. */
  static move(fs: IFileSystem, from: string, to: string): void {
    Write.directory(fs, dirname(to));
    fs.rename(from, to);
  }
}

export default Write;
