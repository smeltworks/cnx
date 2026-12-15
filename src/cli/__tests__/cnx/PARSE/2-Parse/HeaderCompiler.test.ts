/**
 * #1713: a run's headers are read by its target's own compiler, or by one the
 * project names that builds for the target (#1542 ruling 10), read from the
 * real catalog rows.
 */
import { describe, expect, it } from "vitest";
import HeaderCompiler from "../../../../../cnx/PARSE/2-Parse/HeaderCompiler";
import TargetResolver from "../../../../TargetResolver";
import TestResolvedTarget from "../../../../../cnx/types/__testUtils__/testResolvedTarget";
import type ITargetDescription from "../../../../../cnx/types/ITargetDescription";
import NodeFileSystem from "../../../../../cnx/PARSE/1-Discover/NodeFileSystem";
import type IHeaderPreprocessor from "../../../../../cnx/PARSE/2-Parse/preprocessor/types/IHeaderPreprocessor";

/** The row a name denotes, and a settled target for it as 1.4 would give */
function row(name: string): ITargetDescription {
  const description = TargetResolver.byName(name, NodeFileSystem.instance);
  expect(description).toBeDefined();
  return description!;
}

// Pinned machine: whether a row is the build machine's is the fixture's
// claim, not the runner's -- on an AArch64 runner a `linux-x86_64` row
// would not be one, and on a machine with no row `host` denotes nothing.
const target = (row: ITargetDescription, name = row.name) =>
  TestResolvedTarget.of(row, { name, platform: "linux-x64" });

describe("HeaderCompiler.of", () => {
  // `host` resolves to the runner's row, or to nothing on a machine with
  // no row -- the toolchain answer is the row plus the pinned-machine Boolean
  // above, so this names the row.
  it.each([
    ["linux-x86_64", "gcc", []],
    ["atmega328p", "avr-gcc", ["-mmcu=atmega328p"]],
    ["cortex-m7", "arm-none-eabi-gcc", ["-mthumb", "-mcpu=cortex-m7"]],
  ])("reads %s's headers with %s", (name, driver, flags) => {
    expect(HeaderCompiler.of(target(row(name)), null, null)).toEqual({
      driver,
      flags,
    });
  });

  it("a compiler the project names reads the headers, with the target's flags", () => {
    expect(
      HeaderCompiler.of(
        target(row("cortex-m7")),
        "/opt/x/arm-none-eabi-gcc",
        null,
      ),
    ).toEqual({
      driver: "/opt/x/arm-none-eabi-gcc",
      flags: ["-mthumb", "-mcpu=cortex-m7"],
    });
  });

  it("a target that names no toolchain uses the project's compiler", () => {
    const esp32 = { ...row("cortex-m7"), name: "esp32" };
    const bare: ITargetDescription = {
      ...esp32,
      toolchain_triple: undefined,
      toolchain_cpu: undefined,
    };
    expect(
      HeaderCompiler.of(target(bare), "xtensa-esp32-elf-gcc", null),
    ).toEqual({
      driver: "xtensa-esp32-elf-gcc",
      flags: [],
    });
    expect(typeof HeaderCompiler.of(target(bare), null, null)).toBe("string");
  });

  // #1542 ruling 10: `disagreement` measures `__CHAR_UNSIGNED__`, which the
  // database's plain-char flag -- not the machine's default -- decides, so
  // the flag has to reach the probe's argv: a project setting its signedness
  // by flag failed its own probe without it.
  it("carries the compile database's plain-char signedness flag", () => {
    expect(
      HeaderCompiler.of(
        target(row("cortex-m7")),
        "/opt/x/arm-none-eabi-gcc",
        "-funsigned-char",
      ),
    ).toEqual({
      driver: "/opt/x/arm-none-eabi-gcc",
      flags: ["-mthumb", "-mcpu=cortex-m7", "-funsigned-char"],
    });
    // The toolchain's own compiler is not the database's: no flag travels.
    expect(
      HeaderCompiler.of(target(row("cortex-m7")), null, "-funsigned-char"),
    ).toEqual({
      driver: "arm-none-eabi-gcc",
      flags: ["-mthumb", "-mcpu=cortex-m7"],
    });
  });
});

/** A compiler whose `-dM` dump of an empty file is `macros` */
function compilerDefining(macros: Record<string, string>): IHeaderPreprocessor {
  const dump = Object.entries(macros)
    .map(([name, value]) => `#define ${name} ${value}`)
    .join("\n");
  return {
    isAvailable: () => true,
    compilerPath: () => "/usr/bin/gcc",
    compilersFound: () => [],
    preprocess: () => Promise.reject(new Error("not used")),
    missingIncludes: () => Promise.reject(new Error("not used")),
    preprocessUnit: () => Promise.reject(new Error("not used")),
    preprocessString: () =>
      Promise.resolve({
        content: dump,
        sourceMappings: [],
        success: true,
        originalFile: "data-model.c",
      }),
  };
}

// The Linux rows of ADR-049 differ in one fact: plain `char` is signed on the
// x86-64 psABI and unsigned on AAPCS64, and every width and the byte order
// are the same. GCC and Clang spell the unsigned one `__CHAR_UNSIGNED__`, so
// the two dumps below agree with one Linux row each and with neither other.
const LP64_SIGNED = {
  __CHAR_BIT__: "8",
  __SIZEOF_POINTER__: "8",
  __SIZEOF_INT__: "4",
  __SIZEOF_LONG__: "8",
  __SIZEOF_LONG_LONG__: "8",
  __BYTE_ORDER__: "__ORDER_LITTLE_ENDIAN__",
};
const LP64_UNSIGNED = { ...LP64_SIGNED, __CHAR_UNSIGNED__: "1" };
const AVR = {
  ...LP64_SIGNED,
  __SIZEOF_POINTER__: "2",
  __SIZEOF_INT__: "2",
  __SIZEOF_LONG__: "4",
};

describe("HeaderCompiler.disagreement (#1542 ruling 10)", () => {
  it("accepts a compiler that builds for the target's data model", async () => {
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining(LP64_SIGNED),
        target(row("linux-x86_64")),
      ),
    ).toBeNull();
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining(AVR),
        target(row("atmega328p")),
      ),
    ).toBeNull();
  });

  it("accepts each Linux row's own plain-char signedness", async () => {
    // The negative control the next case needs: the two rows cannot be
    // told apart by width, endianness or `char_bits`, so a probe that
    // checked those would accept either compiler for either row.
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining(LP64_UNSIGNED),
        target(row("linux-aarch64")),
      ),
    ).toBeNull();
  });

  it("names the first width that differs", async () => {
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining(AVR),
        target(row("linux-x86_64")),
      ),
    ).toBe(
      "target 'linux-x86_64' has 64-bit pointers, and this compiler's __SIZEOF_POINTER__ gives 16-bit",
    );
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining({ ...LP64_SIGNED, __SIZEOF_LONG__: "4" }),
        target(row("linux-x86_64")),
      ),
    ).toBe(
      "target 'linux-x86_64' has 64-bit long, and this compiler's __SIZEOF_LONG__ gives 32-bit",
    );
  });

  // ADR-049: `host` resolves to a row named for the machine; the message
  // names the target as the run did, so it reads the same on every machine
  it("names the target as the run gave it, not the row it resolved to", async () => {
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining(AVR),
        target(row("linux-x86_64"), "host"),
      ),
    ).toBe(
      "target 'host' has 64-bit pointers, and this compiler's __SIZEOF_POINTER__ gives 16-bit",
    );
  });

  it("rejects a compiler of the other plain-char signedness", async () => {
    // An x86-64 gcc named by `compile_commands.json` for a run whose target
    // is `linux-aarch64`: the same widths, the same byte order, and a
    // `char` the generated code will not agree with. It used to be accepted,
    // because the probe read only widths and the byte order.
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining(LP64_SIGNED),
        target(row("linux-aarch64")),
      ),
    ).toBe(
      "target 'linux-aarch64' has unsigned plain char, and this compiler's is signed",
    );
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining(LP64_UNSIGNED),
        target(row("linux-x86_64"), "host"),
      ),
    ).toBe(
      "target 'host' has signed plain char, and this compiler's is unsigned",
    );
  });

  it("rejects a compiler of the other byte order", async () => {
    expect(
      await HeaderCompiler.disagreement(
        compilerDefining({
          ...LP64_SIGNED,
          __BYTE_ORDER__: "__ORDER_BIG_ENDIAN__",
        }),
        target(row("linux-x86_64")),
      ),
    ).toBe("target 'linux-x86_64' is little-endian, and this compiler is not");
  });

  it("reports a compiler that cannot be run", async () => {
    const broken: IHeaderPreprocessor = {
      ...compilerDefining({}),
      preprocessString: () =>
        Promise.resolve({
          content: "",
          sourceMappings: [],
          success: false,
          error: "avr-gcc: error: unrecognized option '-mthumb'",
          originalFile: "data-model.c",
        }),
    };
    // The row named `host`, pinned -- the name is what the message says.
    expect(
      await HeaderCompiler.disagreement(
        broken,
        target(row("linux-x86_64"), "host"),
      ),
    ).toBe("avr-gcc: error: unrecognized option '-mthumb'");
  });
});

describe("HeaderCompiler.identity (#1250)", () => {
  const gcc = { driver: "gcc", flags: [] };
  const reading = {
    compilerPath: "/usr/bin/gcc",
    defines: { WIDE: "1", DEBUG: true },
    includeSearchPaths: ["/p/include"],
    headerSearchPaths: new Map([["/p/include/w.h", ["/p/include"]]]),
  };

  it("is the same for the same reading, whatever order the defines came in", () => {
    expect(HeaderCompiler.identity(gcc, reading)).toBe(
      HeaderCompiler.identity(gcc, {
        ...reading,
        defines: { DEBUG: true, WIDE: "1" },
      }),
    );
  });

  it.each([
    ["a define", { defines: { DEBUG: true } }],
    ["a define's value", { defines: { WIDE: "0", DEBUG: true } }],
    ["the compiler found on PATH", { compilerPath: "/opt/bin/gcc" }],
    ["the include paths", { includeSearchPaths: ["/q/include"] }],
    [
      "a header's search path",
      { headerSearchPaths: new Map([["/p/include/w.h", ["/q"]]]) },
    ],
  ])("differs when %s differs", (_what, change) => {
    expect(HeaderCompiler.identity(gcc, { ...reading, ...change })).not.toBe(
      HeaderCompiler.identity(gcc, reading),
    );
  });

  it("differs by flags, and names no compiler for a run without one", () => {
    expect(
      HeaderCompiler.identity({ driver: "gcc", flags: ["-m32"] }, reading),
    ).not.toBe(HeaderCompiler.identity(gcc, reading));
    expect(HeaderCompiler.identity(null, reading)).toBe("unpreprocessed");
  });

  it("stays one digest long however many search paths the reading names", () => {
    const paths = Array.from({ length: 400 }, (_, i) => `/sdk/include/${i}`);
    const wide = {
      ...reading,
      includeSearchPaths: paths,
      headerSearchPaths: new Map(paths.map((path) => [`${path}/h.h`, paths])),
    };
    expect(HeaderCompiler.identity(gcc, wide)).toMatch(/^[0-9a-f]{64}$/);
    expect(HeaderCompiler.identity(gcc, reading)).toMatch(/^[0-9a-f]{64}$/);
  });
});
