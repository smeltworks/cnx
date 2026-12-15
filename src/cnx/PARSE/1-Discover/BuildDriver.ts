import { basename, resolve } from "node:path";
import CompilerIdentity from "./CompilerIdentity";
import type ICompileCommand from "./types/ICompileCommand";
import type TEnvironment from "./types/TEnvironment";
import type IFileSystem from "../../types/IFileSystem";
import CompilerCounterpart from "../../utils/CompilerCounterpart";

/**
 * ADR-015: the compiler a file the build compiles is read with. The reader
 * runs no compiler the run does not already trust: the one it is
 * configured with (`CNX_CROSS_COMPILER`, else the compile database's first
 * command's), or that compiler's C or C++ counterpart, which its toolchain
 * installs beside it. A file the build compiles with any other compiler is
 * read with none, and the reader then says nothing of the build. A compile
 * database cannot make the reader run a program by naming it.
 */
class BuildDriver {
  /**
   * The trusted compiler `command`'s own driver is, spelled as the run
   * spells it, or null: the run's own spelling, which the run already
   * runs, or a name that resolves to the same compiler. Each name is
   * resolved without running anything.
   */
  static of(
    command: ICompileCommand,
    configured: string | null,
    environment: TEnvironment,
    fs: IFileSystem,
  ): string | null {
    const own = command.arguments[0];
    if (configured === null || own === undefined || own === "") return null;
    const spelled = BuildDriver.isBare(own)
      ? own
      : resolve(command.directory, own);
    const counterpart = CompilerCounterpart.of(configured);
    const trusted =
      counterpart === null ? [configured] : [configured, counterpart];
    return (
      trusted.find(
        (driver) =>
          own === driver ||
          BuildDriver.denotes(spelled, driver, environment, fs),
      ) ?? null
    );
  }

  /**
   * Whether the build's `spelled` driver is the trusted `driver`: one
   * compiler by `CompilerIdentity`, or one bare name that no `PATH`
   * directory holds. The build's own tool finds such a name in its own
   * folders, as the run finds the trusted one, so the run's file is the
   * one read with.
   */
  private static denotes(
    spelled: string,
    driver: string,
    environment: TEnvironment,
    fs: IFileSystem,
  ): boolean {
    if (CompilerIdentity.sameBinary(spelled, driver, environment, fs)) {
      return true;
    }
    return (
      BuildDriver.isBare(spelled) &&
      basename(driver) === spelled &&
      CompilerIdentity.resolve(spelled, environment, fs) === null
    );
  }

  /** A name with no directory in it, which a search path resolves */
  private static isBare(name: string): boolean {
    return basename(name) === name && !name.includes("\\");
  }
}

export default BuildDriver;
