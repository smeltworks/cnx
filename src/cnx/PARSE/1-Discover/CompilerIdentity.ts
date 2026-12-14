/**
 * Whether two spellings of a compiler name denote the same binary.
 *
 * The signedness flag (#1542 ruling 10) is kept when `CNX_CROSS_COMPILER`
 * repeats the database's driver and dropped when it replaces it, so
 * "same driver" is a real question: an exact string match calls
 * `/usr/bin/arm-none-eabi-gcc` and `arm-none-eabi-gcc` -- one binary, two
 * spellings -- different drivers, and dropping the database's flag for the
 * same compiler then misreports its plain-`char` signedness to its own
 * probe.
 *
 * The answer: identical spelling, or both names resolving -- an absolute
 * path kept as given, a bare one found along `PATH`, first hit wins, as
 * the shell would resolve the argv[0] -- to one existing file, links
 * followed. One real file is one compiler EXCEPT where the file itself
 * picks its compiler by argv[0] (ccache's compiler-named links): there
 * the invoked names must also match. When either name resolves to no
 * file (an uninstalled toolchain, the mock filesystems of unit tests),
 * only the exact match decides: a failed lookup is no evidence that
 * two names differ.
 */
import {
  basename,
  delimiter,
  isAbsolute,
  resolve as joinPath,
} from "node:path";
import type TEnvironment from "./types/TEnvironment";
import type IFileSystem from "../../types/IFileSystem";

class CompilerIdentity {
  /**
   * Executables that choose the compiler by the name they were invoked as:
   * Debian installs `/usr/lib/ccache/gcc` and `/usr/lib/ccache/clang` as
   * links to one `ccache`, which dispatches on argv[0]. One real file is
   * NOT one compiler for these -- the invoked name decides -- so realpath
   * equality alone may not carry the flag between them. Extend the list
   * when another name-dispatcher (sccache, distcc) is reported.
   */
  private static readonly NAME_DISPATCHERS = ["ccache"];

  /** Whether the two names are one compiler: one spelling, or one file. */
  static sameBinary(
    first: string,
    second: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): boolean {
    if (first === second) return true;
    const resolvedFirst = CompilerIdentity.resolve(first, environment, fs);
    const resolvedSecond = CompilerIdentity.resolve(second, environment, fs);
    if (resolvedFirst === null || resolvedSecond === null) return false;
    const canonicalFirst = CompilerIdentity.canonical(fs, resolvedFirst);
    const canonicalSecond = CompilerIdentity.canonical(fs, resolvedSecond);
    if (canonicalFirst !== canonicalSecond) return false;
    // One real file: one compiler, unless that file dispatches on the
    // name it was invoked by -- then only a shared invoked name is one
    // compiler, and different names fail closed on the flag.
    return (
      !CompilerIdentity.dispatchesOnName(canonicalFirst) ||
      basename(first) === basename(second)
    );
  }

  /** Whether the real file picks its compiler by argv[0]. */
  private static dispatchesOnName(realPath: string): boolean {
    return (
      CompilerIdentity.NAME_DISPATCHERS.includes(basename(realPath, ".exe")) ||
      CompilerIdentity.NAME_DISPATCHERS.includes(basename(realPath))
    );
  }

  /**
   * The file a path stands for, links followed. Debian's alternatives make
   * `/usr/bin/cc` and `/usr/bin/gcc` one GCC behind two links, so comparing
   * the link paths would call one compiler two and drop its flag from its
   * own probe. The port's `realpath` when it has one and the resolution
   * succeeds; a missing member or a dangling link says nothing, so the
   * path itself is the answer then. The spelling the compiler is invoked
   * by is never rewritten: this comparison only decides whether to keep
   * the flag.
   */
  private static canonical(fs: IFileSystem, path: string): string {
    if (fs.realpath === undefined) return path;
    try {
      return fs.realpath(path);
    } catch {
      return path;
    }
  }

  /**
   * The file a compiler name denotes through this environment: an absolute
   * path when it exists, else the first `PATH` directory holding it, else
   * null -- no file, no answer.
   */
  private static resolve(
    name: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): string | null {
    if (name === "") return null;
    if (isAbsolute(name)) return fs.exists(name) ? name : null;
    const path = environment.PATH ?? environment.Path ?? "";
    for (const dir of path.split(delimiter)) {
      if (dir === "") continue;
      const candidate = joinPath(dir, name);
      if (fs.exists(candidate)) return candidate;
    }
    return null;
  }
}

export default CompilerIdentity;
