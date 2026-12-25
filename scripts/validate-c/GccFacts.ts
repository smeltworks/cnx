import { execFileSync } from "node:child_process";

import type IGccToolchain from "../../src/cnx/utils/types/IGccToolchain";

/**
 * What a target's GCC says about itself. It is asked once for a target, since a
 * run has thousands of files and a handful of targets.
 */
class GccFacts {
  private static readonly macros = new Map<
    string,
    ReadonlyMap<string, string>
  >();

  /** The macros it predefines for C, by name. */
  static predefinedMacros(
    toolchain: IGccToolchain,
  ): ReadonlyMap<string, string> {
    const compiler = `${toolchain.driverPrefix}gcc`;
    const key = [compiler, ...toolchain.archFlags].join(" ");
    const known = GccFacts.macros.get(key);
    if (known !== undefined) return known;
    const printed = execFileSync(
      compiler,
      [...toolchain.archFlags, "-dM", "-E", "-x", "c", "/dev/null"],
      { encoding: "utf-8", stdio: "pipe", timeout: 30000 },
    );
    const macros = new Map(
      [...printed.matchAll(/^#define (\w+) (.*)$/gm)].map((match) => [
        match[1],
        match[2],
      ]),
    );
    GccFacts.macros.set(key, macros);
    return macros;
  }
}

export default GccFacts;
