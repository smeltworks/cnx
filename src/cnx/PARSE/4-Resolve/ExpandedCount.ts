/**
 * How many arguments, or parameters, C reads a text as once it has replaced
 * the macros the text names (E0982): `pick(PAIR)` passes two where a header
 * says `#define PAIR 1, 2`. cnx reads such a text as written, so a count
 * taken from it may not be the one C compiles.
 */
import type TMacroArgumentCount from "../../types/TMacroArgumentCount";
import TypedefParamParser from "../../utils/TypedefParamParser";
import MacroTokens from "./MacroTokens";
import type IMacroReplacement from "./types/IMacroReplacement";

/**
 * An argument's counts, and "none": nothing, or the `void` with which a list
 * says it has no parameters
 */
type TCount = TMacroArgumentCount | "none";

/** What a macro may be replaced with */
type TReplacementsOf = (name: string) => readonly IMacroReplacement[];

class ExpandedCount {
  /**
   * What an argument that names the macro `name` may be read as, by what
   * replaces each macro the calling file sees
   */
  static ofArgument(
    name: string,
    replacements: ReadonlyMap<string, IMacroReplacement>,
  ): TMacroArgumentCount {
    const replacementsOf = (each: string): readonly IMacroReplacement[] => {
      const replacement = replacements.get(each);
      return replacement === undefined ? [] : [replacement];
    };
    const count = ExpandedCount.ofName(name, replacementsOf, new Map());
    return count === "none" ? "any" : count;
  }

  /**
   * Whether a parameter list may hold another number of parameters than a
   * header spells in it: `int first TAIL`, where some `#define` of `TAIL` is
   * `, int second`. `every` is read when the first list is asked about, since
   * it takes every line of the run's headers.
   */
  static listReader(
    every: () => ReadonlyMap<string, readonly IMacroReplacement[]>,
  ): (list: string) => boolean {
    let replacements: ReadonlyMap<string, readonly IMacroReplacement[]> | null =
      null;
    const replacementsOf = (name: string): readonly IMacroReplacement[] => {
      replacements ??= every();
      return replacements.get(name) ?? [];
    };
    const counted = new Map<string, TCount>();
    return (list) =>
      list.trim() !== "void" &&
      TypedefParamParser.split(list)
        .filter((parameter) => parameter !== "...")
        .some((parameter) => {
          const count = ExpandedCount.ofTokens(
            MacroTokens.of(parameter),
            replacementsOf,
            counted,
          );
          // "optional" here is a use the list itself fills, `SAME(int first)`
          return count === "any" || count === "none";
        });
  }

  /**
   * A macro's count, "one" for a name no macro has. What a function-like
   * macro's own parameters stand for is the use's to say. `counted` holds
   * each macro's answer: C expands no macro inside its own expansion, so one
   * still being read is a name there.
   */
  private static ofName(
    name: string,
    replacementsOf: TReplacementsOf,
    counted: Map<string, TCount>,
  ): TCount {
    const known = counted.get(name);
    if (known !== undefined) return known;
    counted.set(name, "one");
    const counts = replacementsOf(name).map((replacement): TCount => {
      if (replacement.isVariadic) return "any";
      if (replacement.isOnlyItsArguments) return "optional";
      const tokens = MacroTokens.of(replacement.text);
      return ExpandedCount.isParted(tokens)
        ? "any"
        : ExpandedCount.ofTokens(tokens, replacementsOf, counted);
    });
    const count =
      (["any", "none", "optional"] as const).find((each) =>
        counts.includes(each),
      ) ?? "one";
    counted.set(name, count);
    return count;
  }

  /** The count of a text whose own tokens leave it one, by the macros it names */
  private static ofTokens(
    tokens: readonly RegExpExecArray[],
    replacementsOf: TReplacementsOf,
    counted: Map<string, TCount>,
  ): TCount {
    const counts = tokens.map(([token, name], index): TCount => {
      if (name === undefined) return "one";
      if (token === "void" && tokens.length === 1) return "none";
      const count = ExpandedCount.ofName(name, replacementsOf, counted);
      // Only a use that passes something on, `SAME(x)`, is one where it does:
      // `SAME()` is nothing, and `SAME(void)` the `void` of an empty list
      const passed = tokens.slice(index + 1, index + 4).map(([each]) => each);
      const isFilled =
        passed[0] === "(" &&
        passed[1] !== ")" &&
        !(passed[1] === "void" && passed[2] === ")");
      return count === "optional" && !isFilled ? "any" : count;
    });
    if (counts.includes("any")) return "any";
    if (counts.every((count) => count === "none")) return "none";
    return counts.includes("optional") ? "optional" : "one";
  }

  /**
   * Whether a replacement's own tokens make it any number: a comma or `...`
   * outside brackets, a bracket without its other half, or a name `##` forms
   */
  private static isParted(tokens: readonly RegExpExecArray[]): boolean {
    let depth = 0;
    for (const [, , mark] of tokens) {
      if (mark === undefined) continue;
      if (mark === "##" || (depth === 0 && [",", "..."].includes(mark))) {
        return true;
      }
      if ("([{".includes(mark)) depth++;
      if (")]}".includes(mark)) depth--;
      if (depth < 0) return true;
    }
    return depth !== 0;
  }
}

export default ExpandedCount;
