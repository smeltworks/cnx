import { basename } from "node:path";

/** Each C driver's word, with the C++ driver's word that sits beside it */
const COUNTERPARTS: ReadonlyMap<string, string> = new Map([
  ["gcc", "g++"],
  ["g++", "gcc"],
  ["clang", "clang++"],
  ["clang++", "clang"],
  ["cc", "c++"],
  ["c++", "cc"],
]);

/** The C drivers' words */
const C_WORDS = new Set(["gcc", "clang", "cc"]);

/**
 * A driver's file name: what comes before its word (a target triple), the
 * word, and a version or `.exe` after it
 */
const DRIVER_NAME =
  /^(.*?)(g\+\+|gcc|clang\+\+|clang|c\+\+|cc)((?:-\d+(?:\.\d+)*)?(?:\.exe)?)$/;

/**
 * A compiler driver's C or C++ counterpart: the driver a toolchain installs
 * beside it, named alike but for the word that picks the language.
 * `xtensa-esp32s3-elf-g++` sits beside `xtensa-esp32s3-elf-gcc`, `g++-13`
 * beside `gcc-13`, `clang++` beside `clang`, `c++` beside `cc`. Only the
 * name is changed, so the counterpart is in the same directory, or found
 * along the same search path.
 */
class CompilerCounterpart {
  /** The counterpart of `driver`, or null for a name that ends with no driver's word */
  static of(driver: string): string | null {
    const name = basename(driver);
    const match = DRIVER_NAME.exec(name);
    if (match === null) return null;
    const counterpart = COUNTERPARTS.get(match[2]);
    if (counterpart === undefined) return null;
    return (
      driver.slice(0, driver.length - name.length) +
      match[1] +
      counterpart +
      match[3]
    );
  }

  /** The C++ driver of `driver`'s pair: its counterpart for a C driver, else itself */
  static cxxOf(driver: string): string {
    const match = DRIVER_NAME.exec(basename(driver));
    if (match === null || !C_WORDS.has(match[2])) return driver;
    return CompilerCounterpart.of(driver) ?? driver;
  }
}

export default CompilerCounterpart;
