/**
 * How many arguments, or parameters, C reads a text as once it has replaced
 * the macros the text names (E0982): `pick(PAIR)` passes two where a header
 * says `#define PAIR 1, 2`. cnx reads such a text as written, so a count
 * taken from it may not be the one C compiles.
 */
import CTokenSource from "../../utils/CTokenSource";
import TypedefParamParser from "../../utils/TypedefParamParser";

/**
 * Each name of a text in group 1, in group 2 each token that parts it or
 * joins two (a bracket, a comma, `##`, `...`), and any other token
 */
const TOKEN = CTokenSource.anyOf(
  [
    CTokenSource.STRING_LITERAL,
    CTokenSource.CHARACTER_CONSTANT,
    CTokenSource.PP_NUMBER,
    CTokenSource.NAME,
    String.raw`([()[\]{},]|##|\.\.\.)`,
    String.raw`\S`,
  ],
  "g",
);

/**
 * Nothing, or the `void` with which a list says it has no parameters; one
 * argument or parameter; or any number, none included
 */
type TCount = "none" | "one" | "any";

/** Each text a macro may be replaced with, null for one no reader can say */
type TReplacementsOf = (name: string) => readonly (string | null)[];

class ExpandedCount {
  /**
   * Whether an argument that names the macro `name` may be more or fewer than
   * one, by what replaces each macro the calling file sees
   */
  static splitsArgument(
    name: string,
    replacements: ReadonlyMap<string, string | null>,
  ): boolean {
    const replacementsOf = (each: string): readonly (string | null)[] => {
      const replacement = replacements.get(each);
      return replacement === undefined ? [] : [replacement];
    };
    return ExpandedCount.ofName(name, replacementsOf, new Map()) !== "one";
  }

  /**
   * Whether a parameter list may hold another number of parameters than a
   * header spells in it: `int first TAIL`, where some `#define` of `TAIL` is
   * `, int second`. `every` is read when the first list is asked about, since
   * it takes every line of the run's headers.
   */
  static listReader(
    every: () => ReadonlyMap<string, readonly (string | null)[]>,
  ): (list: string) => boolean {
    let replacements: ReadonlyMap<string, readonly (string | null)[]> | null =
      null;
    const replacementsOf = (name: string): readonly (string | null)[] => {
      replacements ??= every();
      return replacements.get(name) ?? [];
    };
    const counted = new Map<string, TCount>();
    return (list) =>
      list.trim() !== "void" &&
      TypedefParamParser.split(list)
        .filter((parameter) => parameter !== "...")
        .some(
          (parameter) =>
            ExpandedCount.ofTokens(
              ExpandedCount.tokens(parameter),
              replacementsOf,
              counted,
            ) !== "one",
        );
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
      if (replacement === null) return "any";
      const tokens = ExpandedCount.tokens(replacement);
      return ExpandedCount.isParted(tokens)
        ? "any"
        : ExpandedCount.ofTokens(tokens, replacementsOf, counted);
    });
    const count =
      (["any", "none"] as const).find((each) => counts.includes(each)) ?? "one";
    counted.set(name, count);
    return count;
  }

  /** The count of a text whose own tokens leave it one, by the macros it names */
  private static ofTokens(
    tokens: readonly RegExpExecArray[],
    replacementsOf: TReplacementsOf,
    counted: Map<string, TCount>,
  ): TCount {
    const counts = tokens.map(([token, name]): TCount => {
      if (name === undefined) return "one";
      return token === "void" && tokens.length === 1
        ? "none"
        : ExpandedCount.ofName(name, replacementsOf, counted);
    });
    if (counts.includes("any")) return "any";
    return counts.every((count) => count === "none") ? "none" : "one";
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

  private static tokens(text: string): RegExpExecArray[] {
    return [...text.matchAll(TOKEN)];
  }
}

export default ExpandedCount;
