import CompilationWords from "./CompilationWords";
import type CompilationTokens from "./CompilationTokens";

/**
 * A name the implementation reserves, which may name a type no declaration
 * gives, as `__builtin_va_list` and `_Float16` do: one with `__` in it, or
 * that starts with `_` and a capital letter
 */
const RESERVED_NAME = /__|^_[A-Z]/;

/**
 * Words the name a declaration gives a type follows, past its attributes:
 * a class's key, an enumeration's, an alias's `using`, and a concept's,
 * whose name may spell a declaration's type as a placeholder's
 * constraint, as `Integral` does in `Integral auto level = 1;`
 */
const BEFORE_A_TYPE_NAME = new Set([
  ...CompilationWords.TYPE_KEYS,
  "using",
  "concept",
]);

/**
 * ADR-015: the names a compilation may give a type, read with no scope
 * from each declaration that may give one: each word of a typedef and of
 * a template's head, past the braces in them, and the word after one
 * BEFORE_A_TYPE_NAME has. A name none of them has, and the implementation
 * does not reserve, names no type anywhere in the compilation, so a
 * statement it starts is no declaration, as `blink(pin), setup();` is
 * none where only a function is named `blink`. A lambda's template head
 * is not read, since no lambda's body is.
 */
class CompilationTypeNames {
  private constructor(
    /**
     * The text of each token of the declarations read that may give a
     * name a type, each such name among them; null where any name may
     * name one
     */
    private readonly words: ReadonlySet<string> | null,
  ) {}

  /**
   * The names `tokens` may give types. Where they have the word `import`,
   * by which a C++ file brings the names of a module its tokens do not
   * have, any name may name one.
   */
  static of(tokens: CompilationTokens): CompilationTypeNames {
    const words = new Set<string>();
    for (let index = 0; index < tokens.length; index++) {
      const text = tokens.text(index);
      if (text === "import") return new CompilationTypeNames(null);
      if (text === "typedef") {
        const end = tokens.endOfPart(index + 1, tokens.length);
        CompilationTypeNames.addWords(tokens, index + 1, end, words);
      } else if (text === "template" && tokens.text(index + 1) === "<") {
        const close = tokens.closing(index + 1);
        CompilationTypeNames.addWords(tokens, index + 2, close, words);
      } else if (BEFORE_A_TYPE_NAME.has(text)) {
        words.add(tokens.text(tokens.pastAttributes(index + 1)));
      }
    }
    return new CompilationTypeNames(words);
  }

  /**
   * The text of each token of `tokens` from `from` to `to`, `to`'s
   * excluded, into `words`, but those in braces, which a type's body has:
   * its members' names are no type's, and any type it declares is read
   * where it is
   */
  private static addWords(
    tokens: CompilationTokens,
    from: number,
    to: number,
    words: Set<string>,
  ): void {
    let index = from;
    while (index < to) {
      words.add(tokens.text(index));
      index =
        tokens.text(index) === "{" ? tokens.closing(index) + 1 : index + 1;
    }
  }

  /** True for a name that may name a type somewhere in the compilation */
  mayName(name: string): boolean {
    return (
      RESERVED_NAME.test(name) || this.words === null || this.words.has(name)
    );
  }
}

export default CompilationTypeNames;
