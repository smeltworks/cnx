/**
 * ADR-049: the build machine, which the target name `host` denotes.
 *
 * `host` is not a catalog row. It names the one row whose `host_platform` is
 * this machine's platform, so one catalog serves every build machine it has a
 * row for, and `host` is unknown on a machine it has none for.
 */
import type ITargetDescription from "../types/ITargetDescription";

class BuildMachine {
  /** The reserved target name for the build machine's catalog row */
  static readonly TARGET = "host";

  /**
   * This machine's platform, spelled as a catalog `host_platform`:
   * `<os>-<cpu>` in Node's names (`linux-x64`, `linux-arm64`, `darwin-arm64`).
   * Read once per run by 1.1 Discover; every later pass reads that value.
   */
  static platform(): string {
    return `${process.platform}-${process.arch}`;
  }

  /**
   * Whether a catalog row describes the machine `platform` is -- the fact
   * `host` denotes, read off the row instead of resolved through the catalog
   * again. This is the one such predicate: the catalog's `host` entry, a
   * settled run's `isBuildMachine` and the harness's matrix cell all derive
   * from it, so none of them can answer the question a different way.
   *
   * `platform` has no default. A caller that leaves it out would be claiming
   * "this process's machine" from inside a pipeline that read its machine
   * once at 1.1 Discover, and the two are not the same thing when the run
   * is about another machine's row.
   */
  static describes(row: ITargetDescription, platform: string): boolean {
    return row.host_platform === platform;
  }
}

export default BuildMachine;
