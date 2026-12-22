import C_IDENTIFIER from "./constants/C_IDENTIFIER";
import C_TYPE_QUALIFIERS from "./constants/C_TYPE_QUALIFIERS";

/**
 * The parentheses of a declarator that declare one pointer, as in
 * `(*rows)[4]` and `(* const make)(void)`: a `*`, the qualifiers it carries,
 * and a name if it has one. The one reading of them for a pointer to an array
 * and a pointer to a function. Read word by word: a pattern for it splits one
 * run of spaces between its quantifiers in many ways (SonarCloud S8786).
 */
class ParenthesizedPointer {
  /**
   * Whether `inner`, the text between the parentheses, is one pointer:
   * `*rows`, `* const`, `*`. Not `**pp`, a pointer to a pointer, nor
   * `*(*f)(int)`, which nests another declarator.
   */
  static isOne(inner: string): boolean {
    const words = inner.replaceAll("*", " * ").split(/\s+/).filter(Boolean);
    const name = words.length > 1 ? words.at(-1) : undefined;
    return (
      words[0] === "*" &&
      words.slice(1, -1).every((word) => C_TYPE_QUALIFIERS.has(word)) &&
      (name === undefined || C_IDENTIFIER.test(name))
    );
  }
}

export default ParenthesizedPointer;
