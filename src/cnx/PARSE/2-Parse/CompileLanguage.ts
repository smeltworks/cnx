import { basename } from "node:path";
import type ICompileCommand from "../1-Discover/types/ICompileCommand";

/** What `-x` names C by */
const C_LANGUAGES = new Set(["c", "c-header"]);

/**
 * ADR-015: whether a compilation is C, as GCC decides it: the last `-x` the
 * command passes, else a driver whose name ends with `++`, which compiles
 * every file as C++, else the file's extension, where only `.c` is C.
 * Anything this does not know is not C, whose rules are the narrower ones.
 */
class CompileLanguage {
  /** True when `driver` compiles `command`'s file as C */
  static isC(command: ICompileCommand, driver: string): boolean {
    const named = CompileLanguage.namedLanguage(command.arguments);
    if (named !== null) return C_LANGUAGES.has(named);
    if (basename(driver).endsWith("++")) return false;
    return command.file.endsWith(".c");
  }

  /** The language the last `-x` in `args` names, or null for none: `-x none` names none */
  private static namedLanguage(args: readonly string[]): string | null {
    let named: string | null = null;
    for (let index = 1; index < args.length; index++) {
      const arg = args[index];
      if (arg === "-x") named = args[index + 1] ?? "";
      else if (arg.startsWith("-x")) named = arg.slice(2);
    }
    return named === "none" ? null : named;
  }
}

export default CompileLanguage;
