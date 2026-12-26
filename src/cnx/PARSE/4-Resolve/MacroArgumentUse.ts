import type TMacroArgumentUse from "../../types/TMacroArgumentUse";
import type IMacroReplacement from "./types/IMacroReplacement";

/** A string or character literal, whose text names no macro and joins none */
const QUOTED = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;

const NAME = /[A-Za-z_]\w*/g;

/** ADR-024: whether a macro's argument is a value where the macro stands */
class MacroArgumentUse {
  /**
   * What the function-like macro `name` makes of its arguments, itself or
   * through a macro its text names; null where no such macro is visible
   */
  static of(
    name: string,
    replacements: ReadonlyMap<string, IMacroReplacement>,
  ): TMacroArgumentUse | null {
    if (replacements.get(name)?.isFunctionLike !== true) return null;
    return MacroArgumentUse.isText(name, replacements, new Set())
      ? "text"
      : "value";
  }

  private static isText(
    name: string,
    replacements: ReadonlyMap<string, IMacroReplacement>,
    read: Set<string>,
  ): boolean {
    const replacement = replacements.get(name);
    if (replacement === undefined || read.has(name)) return false;
    read.add(name);
    const text = replacement.text.replaceAll(QUOTED, " ");
    if (replacement.isFunctionLike && text.includes("#")) return true;
    return [...text.matchAll(NAME)].some(([each]) =>
      MacroArgumentUse.isText(each, replacements, read),
    );
  }
}

export default MacroArgumentUse;
