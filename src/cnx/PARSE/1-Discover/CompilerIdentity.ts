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
 * picks its compiler by argv[0] (ccache's compiler-named links) or its
 * target and driver mode by argv[0] (clang's aliases): there the answer
 * is what the two names make the file DO -- the compiler a wrapper
 * would run, the target and mode a clang alias selects -- not the link.
 * A selection this code cannot enumerate (a target-triple spelling) is
 * not shown to match any other, and a lookup that decides nothing is
 * not the same compiler. When either name resolves to no file (an
 * uninstalled toolchain, the mock filesystems of unit tests), only the
 * exact match decides: a failed lookup is no evidence that two names
 * differ.
 */
import {
  basename,
  delimiter,
  isAbsolute,
  resolve as joinPath,
} from "node:path";
import CompilerLocation from "./CompilerLocation";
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

  /**
   * Compilers that choose their target -- and C/C++ driver mode -- from
   * the name they were invoked as: `aarch64-none-elf-clang` is a link
   * to one clang binary that selects the aarch64 target from argv[0],
   * while `cc`, `gcc` and `clang-18` spellings of the same file all
   * select its default C target. For these the invoked names are
   * compared for what they select, not as text (see
   * `selectsIdentically`). `gcc` is absent on purpose: Debian's `/usr/bin/cc`
   * link reaching `/usr/bin/gcc` is one C driver, and cross-GCC binaries
   * are separate files, where realpath inequality already decides.
   */
  private static readonly NAME_SELECTED_TARGETS = ["clang"];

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
    // One real file: one compiler, unless that file runs the compiler
    // its invoked name names, or selects its target and mode by it.
    if (
      !CompilerIdentity.dispatchesOnName(canonicalFirst) &&
      !CompilerIdentity.selectsTargetByName(canonicalFirst)
    ) {
      return true;
    }
    if (basename(first) === basename(second)) return true;
    // One real clang: what matters is what the two names make it do.
    if (CompilerIdentity.selectsTargetByName(canonicalFirst)) {
      return CompilerIdentity.selectsIdentically(
        basename(first),
        basename(second),
      );
    }
    return CompilerIdentity.dispatcherDriversMatch(
      first,
      second,
      environment,
      fs,
    );
  }

  /**
   * The files that answer when the compiler at `path` is run: the one it
   * leads to and, when that is a dispatcher, the compiler it runs for
   * the name `path` ends in. A dispatcher's own file stays as it is when
   * the compiler under it is upgraded, so what a compiler said about
   * itself holds only while every one of these is unchanged.
   */
  static filesRun(
    path: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): string[] {
    const file = CompilerIdentity.canonical(fs, path);
    if (!CompilerIdentity.dispatchesOnName(file)) return [file];
    const driver = CompilerIdentity.effectiveDriver(
      basename(path),
      environment,
      fs,
    );
    return driver === null ? [file] : [file, driver];
  }

  /**
   * Whether one name-dispatcher run under two invoked names runs one
   * compiler: each invoked name is looked up the way ccache looks it
   * up -- its own search path, links resolving back to ccache skipped
   * rather than run -- and the compilers found must be one real file,
   * and one selection: a clang underneath compares what the names
   * select, not their spelling. Debian's `/usr/lib/ccache/cc` and
   * `/usr/lib/ccache/gcc` are one GCC when the rest of the search
   * path names one (its `/usr/bin/cc` is a link to `/usr/bin/gcc`);
   * they are two compilers when it names gcc and clang.
   */
  private static dispatcherDriversMatch(
    first: string,
    second: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): boolean {
    const driverFirst = CompilerIdentity.effectiveDriver(
      basename(first),
      environment,
      fs,
    );
    const driverSecond = CompilerIdentity.effectiveDriver(
      basename(second),
      environment,
      fs,
    );
    if (driverFirst === null || driverSecond === null) return false;
    if (driverFirst !== driverSecond) return false;
    // One real driver: one compiler, unless it selects its target and
    // driver mode by the name it was looked up under.
    if (CompilerIdentity.selectsTargetByName(driverFirst)) {
      return CompilerIdentity.selectsIdentically(
        basename(first),
        basename(second),
      );
    }
    return true;
  }

  /**
   * Whether two spellings of a name-selected compiler make it do the
   * same thing: plain spellings (`cc`, `gcc`, `clang`, `clang-18`) all
   * select clang's default target and C driver and match one another;
   * a target-triple spelling (`aarch64-none-elf-clang`) selects a
   * target this code cannot enumerate, and a C++ driver spelling
   * (`clang++`, `c++`) runs a different driver -- neither can be
   * shown to match any other name.
   */
  private static selectsIdentically(first: string, second: string): boolean {
    return (
      !CompilerIdentity.carriesTargetTriple(first) &&
      !CompilerIdentity.carriesTargetTriple(second) &&
      first.includes("++") === second.includes("++")
    );
  }

  /** Whether a spelling puts a target triple in front of clang. */
  private static carriesTargetTriple(name: string): boolean {
    return /-(?:clang\+\+|clang)(?:-\d.*)?$/.test(basename(name, ".exe"));
  }

  /**
   * The file the dispatcher would run for an invoked name: its own
   * search path -- ccache's `path` setting exported as `CCACHE_PATH`
   * where that is non-empty, `PATH` otherwise, an empty value meaning
   * unset -- first directory holding it, links followed; null when
   * nothing is left to decide. A candidate that resolves back to a
   * wrapper is ccache looking at its own link, so it is skipped and
   * the search continues, exactly as ccache keeps searching -- one
   * directory's exact spelling (a trailing separator) is never the
   * reason to stop.
   */
  private static effectiveDriver(
    invoked: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): string | null {
    const path =
      environment.CCACHE_PATH || environment.PATH || environment.Path || "";
    for (const dir of path.split(delimiter)) {
      if (dir === "") continue;
      const candidate = joinPath(dir, invoked);
      if (!fs.exists(candidate)) continue;
      const driver = CompilerIdentity.canonical(fs, candidate);
      if (CompilerIdentity.dispatchesOnName(driver)) continue;
      return driver;
    }
    return null;
  }

  /** Whether the real file picks its compiler by argv[0]. */
  private static dispatchesOnName(realPath: string): boolean {
    return (
      CompilerIdentity.NAME_DISPATCHERS.includes(basename(realPath, ".exe")) ||
      CompilerIdentity.NAME_DISPATCHERS.includes(basename(realPath))
    );
  }

  /** Whether the real file selects its target and mode by argv[0]. */
  private static selectsTargetByName(realPath: string): boolean {
    const name = basename(realPath, ".exe");
    for (const compiler of CompilerIdentity.NAME_SELECTED_TARGETS) {
      if (
        name === compiler ||
        name === `${compiler}++` ||
        name.startsWith(`${compiler}-`) ||
        name.startsWith(`${compiler}++-`)
      ) {
        return true;
      }
    }
    return false;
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
   * null -- no file, no answer. Nothing is run to find it.
   */
  static resolve(
    name: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): string | null {
    if (name === "") return null;
    if (isAbsolute(name)) return fs.exists(name) ? name : null;
    return CompilerLocation.onPath(name, environment, fs);
  }
}

export default CompilerIdentity;
