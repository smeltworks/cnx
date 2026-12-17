import { createHash } from "node:crypto";

import TargetToolchain from "../../utils/TargetToolchain";
import type TResolvedTarget from "../../types/TResolvedTarget";
import type IHeaderCompiler from "./preprocessor/types/IHeaderCompiler";
import type IHeaderPreprocessor from "./preprocessor/types/IHeaderPreprocessor";
import type IHeaderSource from "../1-Discover/types/IHeaderSource";

class HeaderCompiler {
  /**
   * #1713: a run's headers are read by its target's own compiler, chosen by
   * the rule the target matrix compiles by (`TargetToolchain`): `gcc` for
   * the build machine's row, `avr-gcc` for AVR, `arm-none-eabi-gcc` for Cortex-M, with the
   * target's flags. A compiler the project names (`configured`) reads them
   * instead, with the same flags, once `disagreement` finds it builds for the
   * target (#1542 ruling 10). Otherwise, why there is no compiler.
   *
   * The settled target arrives whole: which row it is, whether that row is
   * this machine's, and what the run called it are three readings of it, and
   * taking them as three parameters lets a caller pair one target's row with
   * another's Boolean. `charFlag` is the compile database's plain-char signedness
   * token, carried so the probe below measures the build the database
   * describes rather than the compiler's machine default.
   */
  static of(
    target: TResolvedTarget,
    configured: string | null,
    charFlag: string | null,
  ): IHeaderCompiler | string {
    const gcc = TargetToolchain.gccFor(
      target.description,
      target.isBuildMachine,
    );
    const flags = typeof gcc === "string" ? [] : gcc.archFlags;
    if (configured !== null)
      return {
        driver: configured,
        // The flag travels with the compiler it describes. #1542's probe
        // reads `__CHAR_UNSIGNED__`, which this flag -- not the machine's
        // default -- decides (measured: this box's gcc defines the macro;
        // `gcc -fsigned-char` does not). A flag left out of the probe made
        // a project setting its plain-char signedness by flag fail its own
        // probe.
        flags: charFlag === null ? flags : [...flags, charFlag],
      };
    return typeof gcc === "string"
      ? gcc
      : { driver: `${gcc.driverPrefix}gcc`, flags };
  }

  /**
   * #1542 ruling 10: a compiler the project names must build for the run's
   * target, and its own data-model macros say what it builds for. Null when
   * they agree; otherwise, the first way they differ. The name in the message
   * is the target as the run named it, so `host` reads the same on every
   * build machine.
   */
  static async disagreement(
    preprocessor: IHeaderPreprocessor,
    target: TResolvedTarget,
  ): Promise<string | null> {
    const description = target.description;
    const probe = await preprocessor.preprocessString("", "data-model.c", {
      dumpMacros: true,
    });
    if (!probe.success) {
      return probe.error ?? "the compiler could not be run";
    }
    const macros = new Map(
      [...probe.content.matchAll(/^#define (\w+) (.*)$/gm)].map((match) => [
        match[1],
        match[2].trim(),
      ]),
    );
    const charBits = Number(macros.get("__CHAR_BIT__"));
    if (charBits !== description.char_bits) {
      return `target '${target.name}' has ${description.char_bits}-bit char, and this compiler's __CHAR_BIT__ is ${macros.get("__CHAR_BIT__") ?? "undefined"}`;
    }
    for (const width of HeaderCompiler.DATA_MODEL) {
      const expected = description[width.field];
      const bits = Number(macros.get(width.macro)) * charBits;
      if (bits !== expected) {
        const given = Number.isNaN(bits) ? "none" : String(bits) + "-bit";
        return `target '${target.name}' has ${expected}-bit ${width.what}, and this compiler's ${width.macro} gives ${given}`;
      }
    }
    // GCC and Clang spell an unsigned plain `char` with `__CHAR_UNSIGNED__`
    // (measured here: the aarch64 gcc's default defines it, `-fsigned-char`
    // removes it), and the catalog's two Linux rows differ in nothing else
    // -- same LP64 widths, same endianness. Without this, an x86-64 gcc
    // named by `compile_commands.json` passed for `--target linux-aarch64`,
    // and every header was read with the wrong plain-char signedness.
    const charSigned = !macros.has("__CHAR_UNSIGNED__");
    if (charSigned !== description.char_signed) {
      return `target '${target.name}' has ${description.char_signed ? "signed" : "unsigned"} plain char, and this compiler's is ${charSigned ? "signed" : "unsigned"}`;
    }
    const bigEndian = macros.get("__BYTE_ORDER__") === "__ORDER_BIG_ENDIAN__";
    if (bigEndian !== description.big_endian) {
      return `target '${target.name}' is ${description.big_endian ? "big" : "little"}-endian, and this compiler is not`;
    }
    return null;
  }

  private static readonly DATA_MODEL: ReadonlyArray<{
    readonly field:
      | "pointer_bits"
      | "int_bits"
      | "long_bits"
      | "long_long_bits";
    readonly macro: string;
    readonly what: string;
  }> = [
    { field: "pointer_bits", macro: "__SIZEOF_POINTER__", what: "pointers" },
    { field: "int_bits", macro: "__SIZEOF_INT__", what: "int" },
    { field: "long_bits", macro: "__SIZEOF_LONG__", what: "long" },
    {
      field: "long_long_bits",
      macro: "__SIZEOF_LONG_LONG__",
      what: "long long",
    },
  ];

  /**
   * Who read a run's headers, as a cache names it: what one compiler declares
   * for a header another may not (`uintptr_t` is 64-bit for `gcc`, 32-bit for
   * `arm-none-eabi-gcc -mcpu=cortex-m7`), and what one run's defines and
   * search paths select another's may not (#1250). So it names the compiler
   * where it was found, its flags, the defines and every search path.
   * `null`: the text was read as written.
   *
   * A digest of those, never the text: every header's cache record carries
   * it, and the text grows with the search paths. An ESP32 Arduino database
   * gives each header its own list of several hundred, which made the text
   * 4.8 MB, so 113 headers' records made a cache of 556 MB -- past the
   * longest string JavaScript can write, and the run failed writing it.
   */
  static identity(
    compiler: IHeaderCompiler | null,
    reading: {
      readonly compilerPath: string | null;
      readonly defines: Readonly<Record<string, string | boolean>>;
      readonly includeSearchPaths: readonly string[];
      readonly headerSearchPaths: ReadonlyMap<string, readonly string[]>;
    },
  ): string {
    if (compiler === null) return "unpreprocessed";
    const named = JSON.stringify({
      compiler: HeaderCompiler.key(compiler),
      path: reading.compilerPath,
      defines: Object.entries(reading.defines).sort(([a], [b]) =>
        a.localeCompare(b),
      ),
      includePaths: reading.includeSearchPaths,
      headerPaths: [...reading.headerSearchPaths].sort(([a], [b]) =>
        a.localeCompare(b),
      ),
    });
    return createHash("sha256").update(named).digest("hex");
  }

  /**
   * What one header's cache record is good for: `reader`, and the text the
   * header was read as, in the language it was parsed as. The headers before it can change that text while its
   * file does not: `#ifdef BIG` after an earlier include's `#define BIG`.
   */
  static readerOf(reader: string, source: IHeaderSource): string {
    return JSON.stringify({
      reader,
      text: createHash("sha256").update(source.text).digest("hex"),
      language: source.language,
    });
  }

  /** One compiler run's key: its driver and flags */
  static key(compiler: IHeaderCompiler): string {
    return [compiler.driver, ...compiler.flags].join("\0");
  }
}

export default HeaderCompiler;
