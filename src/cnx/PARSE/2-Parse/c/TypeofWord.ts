import type { CharStream } from "antlr4ng";
import CharactersAhead from "./CharactersAhead";

/**
 * Tells GNU C's and C23's keyword `typeof` (and C23's `typeof_unqual`) from
 * the name, which C99 allows: `int typeof;` declares a variable there.
 *
 * The keyword always has its operand behind it in brackets, so the word with
 * no bracket behind it is a name. With one it is the token `Typeof`, which
 * the grammar reads as the keyword where a type can stand, `typeof(int)
 * count;`, and as a name where a declaration lets a bracket follow one: a
 * function's, `int typeof(int value);`, and a typedef's, `typeof
 * (*handler)(void);`. A call of such a function in a body is an expression
 * the parser does not read, which costs the header no declaration.
 *
 * Read as a name in front of its operand, the word was a typedef name with a
 * bracket behind it that no rule takes, and the parser's recovery dropped
 * every declaration of the header that stood behind it.
 */
class TypeofWord {
  /** True when a bracket follows the word that ends in front of the next character of `characters` */
  static hasBracketBehind(characters: CharStream): boolean {
    const behindWord = CharactersAhead.pastBlanks(characters, 1);
    return CharactersAhead.characterAt(characters, behindWord) === "(";
  }
}

export default TypeofWord;
