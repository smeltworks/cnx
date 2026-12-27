import type TMacroArgumentUse from "../../types/TMacroArgumentUse";
import MacroTokens from "./MacroTokens";
import type IMacroReplacement from "./types/IMacroReplacement";

type TReplacements = ReadonlyMap<string, IMacroReplacement>;

/** A bracket a macro's text has open: the macros called there, if any, and which argument it is in */
interface IOpenBracket {
  readonly callees: readonly string[];
  argument: number;
}

/** ADR-024: whether a macro's argument is a value where the macro stands */
class MacroArgumentUse {
  /**
   * What the function-like macro `name` makes of the argument at `argument`,
   * itself or through a macro its text passes it to; null where no such macro
   * is visible
   */
  static of(
    name: string,
    argument: number,
    replacements: TReplacements,
  ): TMacroArgumentUse | null {
    if (MacroArgumentUse.called(name, replacements) === null) return null;
    return MacroArgumentUse.isText(name, argument, replacements, new Set())
      ? "text"
      : "value";
  }

  private static isText(
    name: string,
    argument: number,
    replacements: TReplacements,
    read: Set<string>,
  ): boolean {
    const macro = MacroArgumentUse.called(name, replacements);
    const use = `${name} ${argument}`;
    if (macro?.parameters == null || read.has(use)) return false;
    read.add(use);
    const last = macro.parameters.length - 1;
    // A variadic macro's last parameter stands for every argument from there
    const at = macro.isVariadic ? Math.min(argument, last) : argument;
    const parameter = macro.parameters[at];
    const tokens = MacroTokens.of(macro.text).map(([token]) => token);
    const open: IOpenBracket[] = [];
    return tokens.some((token, index) => {
      if (token === "(") {
        const callees = MacroArgumentUse.calleesBefore(tokens, index);
        open.push({ callees, argument: 0 });
      } else if (token === ")") open.pop();
      else if (token === "," && open.length > 0)
        open[open.length - 1].argument++;
      if (token !== parameter) return false;
      return (
        MacroArgumentUse.isJoined(tokens, index) ||
        open.some((bracket) =>
          bracket.callees.some((callee) =>
            MacroArgumentUse.isText(
              callee,
              bracket.argument + argument - at,
              replacements,
              read,
            ),
          ),
        )
      );
    });
  }

  /**
   * Whether `#` quotes the token at `index` or `##` joins it to another. In
   * `, ##__VA_ARGS__` the `##` only drops the comma of an empty list.
   */
  private static isJoined(tokens: readonly string[], index: number): boolean {
    const before = tokens[index - 1];
    return (
      before === "#" ||
      (before === "##" && tokens[index - 2] !== ",") ||
      tokens[index + 1] === "##"
    );
  }

  /**
   * What the bracket at `index` may call: the name before it, or, where a
   * call before it chooses the name, `PICK(__VA_ARGS__, TWO, ONE)(__VA_ARGS__)`,
   * any the text has
   */
  private static calleesBefore(
    tokens: readonly string[],
    index: number,
  ): readonly string[] {
    if (index === 0) return [];
    return tokens[index - 1] === ")" ? tokens : [tokens[index - 1]];
  }

  /** The function-like macro a call of `name` uses, `#define SEND WRITE` followed; null for none */
  private static called(
    name: string,
    replacements: TReplacements,
  ): IMacroReplacement | null {
    const followed = new Set<string>();
    let each = name;
    while (!followed.has(each)) {
      followed.add(each);
      const replacement = replacements.get(each);
      if (replacement === undefined) return null;
      if (replacement.parameters !== null) return replacement;
      each = replacement.text.trim();
    }
    return null;
  }
}

export default MacroArgumentUse;
