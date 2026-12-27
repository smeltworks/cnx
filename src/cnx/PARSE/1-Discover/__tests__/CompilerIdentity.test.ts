/**
 * #1542 ruling 10's "same driver" question: the signedness flag is kept for
 * the database's own compiler, so one binary spelled two ways (the database's
 * absolute argv[0], the override's bare `PATH` name) must not read as a
 * replacement -- and two binaries must not read as one.
 */
import { describe, expect, it } from "vitest";
import CompilerIdentity from "../CompilerIdentity";
import IFileSystem from "../../../types/IFileSystem";
import TestFileSystem from "../../../types/__testUtils__/TestFileSystem";

/**
 * A filesystem whose every file that exists can be run: a compiler is
 * looked up as `CompilerLocation` finds one, by an executable file
 */
const withExecutables = (stubs: Partial<IFileSystem>): IFileSystem =>
  TestFileSystem.with({ ...stubs, isExecutable: stubs.exists });

const fsWith = (paths: string[]): IFileSystem =>
  withExecutables({
    readFile: (path: string) => {
      if (!paths.includes(path)) throw new Error(`File not found: ${path}`);
      return "";
    },
    exists: (path: string) => paths.includes(path),
    isDirectory: () => false,
    isFile: (path: string) => paths.includes(path),
    readdir: () => [],
    stat: () => ({ mtimeMs: 0, ctimeMs: 0 }),
  });

describe("CompilerIdentity.sameBinary", () => {
  it("one spelling is one compiler, whatever the filesystem holds", () => {
    expect(CompilerIdentity.sameBinary("gcc", "gcc", {}, fsWith([]))).toBe(
      true,
    );
  });

  // The compile database's argv[0] is absolute; CNX_CROSS_COMPILER is what
  // the user typed, resolved by the shell along PATH. One binary, both
  // spellings.
  it("a bare name found on PATH is the absolute binary it reaches", () => {
    const fs = fsWith(["/usr/bin/arm-none-eabi-gcc"]);
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/arm-none-eabi-gcc",
        "arm-none-eabi-gcc",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(true);
    // The same question asked in the other order.
    expect(
      CompilerIdentity.sameBinary(
        "arm-none-eabi-gcc",
        "/usr/bin/arm-none-eabi-gcc",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(true);
  });

  // Two toolchains on PATH, both holding arm-none-eabi-gcc: the shell -- and
  // so the probe -- would run the first one, which is not the binary the
  // database's absolute path names.
  it("the first PATH hit decides, and another binary is not the same", () => {
    const fs = fsWith([
      "/opt/older/arm-none-eabi-gcc",
      "/usr/bin/arm-none-eabi-gcc",
    ]);
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/arm-none-eabi-gcc",
        "arm-none-eabi-gcc",
        { PATH: "/opt/older:/usr/bin" },
        fs,
      ),
    ).toBe(false);
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/arm-none-eabi-gcc",
        "arm-none-eabi-gcc",
        { PATH: "/usr/bin:/opt/older" },
        fs,
      ),
    ).toBe(true);
  });

  // A name that resolves to no file carries no information: a mock
  // filesystem, an uninstalled toolchain, an empty PATH. Then only the
  // exact spelling decides, and a failed lookup never invents a match.
  it("resolves to nothing: only the exact spelling decides", () => {
    const fs = fsWith([]);
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/gcc",
        "gcc",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(false);
    expect(CompilerIdentity.sameBinary("/usr/bin/gcc", "gcc", {}, fs)).toBe(
      false,
    );
  });

  it("an absolute path only counts when that file exists", () => {
    const fs = fsWith(["/usr/bin/gcc"]);
    expect(
      CompilerIdentity.sameBinary("/usr/bin/gcc", "/usr/bin/gcc", {}, fs),
    ).toBe(true);
    expect(
      CompilerIdentity.sameBinary("/usr/bin/gcc", "/opt/gcc", {}, fs),
    ).toBe(false);
  });

  // Debian's alternatives: `/usr/bin/cc` and `/usr/bin/gcc` are two links
  // to one GCC. Comparing link paths would call one compiler two and
  // drop its flag from its own probe.
  it("two links to one real file are one compiler", () => {
    const real = "/usr/bin/gcc-13";
    const fs = withExecutables({
      exists: (path: string) =>
        ["/usr/bin/cc", "/usr/bin/gcc", real].includes(path),
      realpath: (path: string) => {
        if (path !== "/usr/bin/cc" && path !== "/usr/bin/gcc") {
          throw new Error(
            `ENOENT: no such file or directory, realpath '${path}'`,
          );
        }
        return real;
      },
    });
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/cc",
        "gcc",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(true);
  });

  it("links to different real files are two compilers", () => {
    const fs = withExecutables({
      exists: (path: string) => ["/usr/bin/cc", "/usr/bin/gcc"].includes(path),
      realpath: (path: string) =>
        path === "/usr/bin/cc" ? "/usr/bin/gcc-13" : "/usr/bin/gcc-12",
    });
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/cc",
        "gcc",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(false);
  });

  // A link whose target the run cannot see resolves to nothing: the
  // comparison falls back to the link paths themselves -- no invented
  // equality, and two names for the same link still match.
  it("a dangling link falls back to the link path", () => {
    const fs = withExecutables({
      exists: (path: string) => ["/usr/bin/cc", "/opt/x/cc"].includes(path),
      realpath: (path: string) => {
        throw new Error(
          `ENOENT: no such file or directory, realpath '${path}'`,
        );
      },
    });
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/cc",
        "cc",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(true);
    expect(
      CompilerIdentity.sameBinary("/usr/bin/cc", "cc", { PATH: "/opt/x" }, fs),
    ).toBe(false);
  });

  // ccache dispatches on the name it was invoked by: compiler-named links
  // reach one binary but run different compilers -- realpath equality is
  // not identity there (negative control, beside the cc/gcc alias test
  // above, which must keep passing).
  it("compiler-named links to one dispatcher are two compilers", () => {
    const fs = withExecutables({
      exists: (path: string) => path.startsWith("/usr/lib/ccache/"),
      realpath: (path: string) =>
        path.startsWith("/usr/lib/ccache/") ? "/usr/local/bin/ccache" : path,
    });
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/gcc",
        "clang",
        { PATH: "/usr/lib/ccache" },
        fs,
      ),
    ).toBe(false);
    // The same invoked name through the dispatcher is one compiler.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/gcc",
        "gcc",
        { PATH: "/usr/lib/ccache" },
        fs,
      ),
    ).toBe(true);
  });

  // ccache hides its own link directory when finding the compiler to run,
  // so two invoked names can reach one real compiler after all: Debian's
  // cc alternative is a link to the gcc the gcc name reaches.
  it("ccache's cc and gcc names are one compiler when PATH names one GCC", () => {
    const fs = withExecutables({
      exists: (path: string) =>
        path.startsWith("/usr/lib/ccache/") ||
        path === "/usr/bin/cc" ||
        path === "/usr/bin/gcc" ||
        path === "/usr/bin/clang",
      realpath: (path: string) =>
        path.startsWith("/usr/lib/ccache/")
          ? "/usr/local/bin/ccache"
          : path === "/usr/bin/cc"
            ? "/usr/bin/gcc"
            : path,
    });
    const environment = { PATH: "/usr/lib/ccache:/usr/bin" };
    expect(
      CompilerIdentity.sameBinary("/usr/lib/ccache/cc", "gcc", environment, fs),
    ).toBe(true);
    // The same links over a PATH that names gcc and clang: two compilers.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/cc",
        "clang",
        environment,
        fs,
      ),
    ).toBe(false);
  });

  // A lookup that lands on another dispatcher says nothing about which
  // compiler would finally run, and nothing is never "the same one".
  it("names whose lookup reaches another dispatcher decide nothing", () => {
    const fs = withExecutables({
      exists: (path: string) =>
        path.startsWith("/usr/lib/ccache/") || path.startsWith("/opt/ccache/"),
      realpath: (path: string) =>
        path.startsWith("/usr/lib/ccache/") || path.startsWith("/opt/ccache/")
          ? "/usr/local/bin/ccache"
          : path,
    });
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/gcc",
        "clang",
        { PATH: "/usr/lib/ccache:/opt/ccache" },
        fs,
      ),
    ).toBe(false);
  });

  // clang derives its default target and driver mode from the name it
  // was invoked as: the question is what the names SELECT, not the
  // spelling. Versioned and plain aliases are one compiler; a target
  // triple or a C++ driver spelling selects something else.
  it("clang aliases are one compiler when the names select the same target and mode", () => {
    const fs = withExecutables({
      exists: (path: string) =>
        [
          "/usr/bin/clang-18",
          "/usr/bin/clang",
          "/usr/bin/cc",
          "/usr/bin/gcc",
          "/usr/bin/clang++",
          "/usr/bin/aarch64-none-elf-clang",
        ].includes(path) || path.startsWith("/usr/lib/ccache/"),
      realpath: (path: string) =>
        path.startsWith("/usr/lib/ccache/")
          ? "/usr/local/bin/ccache"
          : path === "/usr/bin/clang-18"
            ? path
            : path.startsWith("/usr/bin/")
              ? "/usr/bin/clang-18"
              : path,
    });
    // Versioned and unversioned spellings of one clang, both plain C
    // selections of its default target: one compiler -- as absolute
    // spellings, with no PATH to consult at all.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/clang-18",
        "/usr/bin/clang",
        { PATH: "" },
        fs,
      ),
    ).toBe(true);
    // Debian's clang-as-cc and clang-as-gcc alternatives: one clang,
    // both default C selections.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/cc",
        "/usr/bin/gcc",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(true);
    // A target-triple spelling selects a target no other name can be
    // shown to share -- directly...
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/aarch64-none-elf-clang",
        "clang-18",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(false);
    // -- and through ccache, where the drivers are equal clang.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/aarch64-none-elf-clang",
        "clang",
        { PATH: "/usr/lib/ccache:/usr/bin" },
        fs,
      ),
    ).toBe(false);
    // C++ driver spelling against the C one: a different mode.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/clang++",
        "clang-18",
        { PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(false);
    // One invoked name through ccache is one compiler.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/clang",
        "clang",
        { PATH: "/usr/lib/ccache:/usr/bin" },
        fs,
      ),
    ).toBe(true);
  });

  // ccache looks the compiler up in its `path` setting, exported as
  // CCACHE_PATH, INSTEAD of PATH: what those directories name decides
  // what runs -- not what ordinary PATH aliases would suggest.
  it("the driver search honors CCACHE_PATH over PATH", () => {
    const fs = withExecutables({
      exists: (path: string) =>
        path.startsWith("/usr/lib/ccache/") ||
        path === "/opt/drivers/cc" ||
        path === "/opt/drivers/gcc" ||
        path === "/opt/drivers/clang" ||
        path === "/usr/bin/cc" ||
        path === "/usr/bin/gcc" ||
        path === "/usr/bin/ccache",
      realpath: (path: string) =>
        path.startsWith("/usr/lib/ccache/")
          ? "/usr/bin/ccache"
          : path === "/opt/drivers/cc"
            ? "/opt/drivers/clang"
            : path === "/usr/bin/cc"
              ? "/usr/bin/gcc"
              : path,
    });
    // PATH would say cc and gcc are one GCC; ccache's CCACHE_PATH
    // runs clang for cc and gcc for gcc -- two compilers.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/cc",
        "gcc",
        { PATH: "/usr/lib/ccache:/usr/bin", CCACHE_PATH: "/opt/drivers" },
        fs,
      ),
    ).toBe(false);
    // With CCACHE_PATH naming one GCC, the names are one compiler even
    // though PATH holds nothing but the ccache directory.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/cc",
        "gcc",
        { PATH: "/usr/lib/ccache", CCACHE_PATH: "/usr/bin" },
        fs,
      ),
    ).toBe(true);
    // An EMPTY CCACHE_PATH means unset, not an empty search path:
    // ccache performs the ordinary PATH search after all.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/cc",
        "gcc",
        { PATH: "/usr/lib/ccache:/usr/bin", CCACHE_PATH: "" },
        fs,
      ),
    ).toBe(true);
    // A trailing separator on the ccache directory must not stop the
    // search at ccache's own link: the candidate is skipped because
    // it resolves back to ccache, not because a spelling matched.
    expect(
      CompilerIdentity.sameBinary(
        "/usr/lib/ccache/cc",
        "gcc",
        { PATH: "/usr/lib/ccache", CCACHE_PATH: "/usr/lib/ccache/:/usr/bin" },
        fs,
      ),
    ).toBe(true);
  });

  it("reads Path when PATH is unset", () => {
    // Windows names it `Path`; the lookup itself is platform-agnostic,
    // so the fallback branch is exercised here with POSIX paths.
    const fs = fsWith(["/usr/bin/gcc"]);
    expect(
      CompilerIdentity.sameBinary(
        "/usr/bin/gcc",
        "gcc",
        { Path: "/usr/bin" },
        fs,
      ),
    ).toBe(true);
  });
});

describe("CompilerIdentity.filesRun", () => {
  /** Debian's: `gcc` first on the PATH as a link to ccache, over two compilers */
  const debian = withExecutables({
    exists: (path: string) =>
      ["/usr/lib/ccache/gcc", "/usr/bin/gcc", "/opt/gcc/gcc"].includes(path),
    realpath: (path: string) =>
      new Map([
        ["/usr/lib/ccache/gcc", "/usr/bin/ccache"],
        ["/usr/bin/gcc", "/usr/bin/x86_64-linux-gnu-gcc-13"],
      ]).get(path) ?? path,
  });
  const PATH = "/usr/lib/ccache:/usr/bin";

  it("is the file a compiler's links lead to", () => {
    expect(CompilerIdentity.filesRun("/usr/bin/gcc", { PATH }, debian)).toEqual(
      ["/usr/bin/x86_64-linux-gnu-gcc-13"],
    );
  });

  it("is ccache and the compiler it runs, under a ccache link", () => {
    expect(
      CompilerIdentity.filesRun("/usr/lib/ccache/gcc", { PATH }, debian),
    ).toEqual(["/usr/bin/ccache", "/usr/bin/x86_64-linux-gnu-gcc-13"]);
  });

  it("finds that compiler on CCACHE_PATH, where ccache looks first", () => {
    expect(
      CompilerIdentity.filesRun(
        "/usr/lib/ccache/gcc",
        { PATH, CCACHE_PATH: "/opt/gcc" },
        debian,
      ),
    ).toEqual(["/usr/bin/ccache", "/opt/gcc/gcc"]);
  });

  it("is ccache alone when it finds no compiler to run", () => {
    expect(
      CompilerIdentity.filesRun(
        "/usr/lib/ccache/gcc",
        { PATH: "/usr/lib/ccache" },
        debian,
      ),
    ).toEqual(["/usr/bin/ccache"]);
  });
});
