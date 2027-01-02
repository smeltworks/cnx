import { Token } from "antlr4ng";
import type { CharStream } from "antlr4ng";
import CompilationWords from "../CompilationWords";
import CharactersAhead from "./CharactersAhead";
import { CParser } from "./grammar/CParser";

/**
 * Tells GNU C's keyword `asm` from the name `asm`, which C99 allows: `int
 * asm(void);` declares a function there. A C lexer has one of these, shows it
 * each token it reads, and asks it at each `asm`.
 *
 * The word is the keyword where assembly can stand and assembly follows.
 * Assembly can stand at the header's start, behind a mark that ends a
 * statement, a declaration, a declarator or a label, and behind a word that
 * no value follows: `values[asm("pattern")]` and `return asm(code);` call a
 * function. Assembly follows where the word has `(` and a string behind it,
 * its template or its label, with qualifiers between or none. A macro may
 * stand for the string where qualifiers do stand between, and behind `)` or
 * `]`, which end a declarator: there it is a label. A bracket that starts with
 * anything else is a declarator's or a call's: `asm volatile (*handler)(void);`.
 *
 * A block of assembly, `asm { ... }`, starts nowhere a tag stands: `struct
 * asm { int value; };` declares a type.
 *
 * The qualifiers are read from the grammar, which is the one list of them.
 */
class AssemblyStart {
  /** Marks assembly can stand behind; "" is the header's start */
  private static readonly MARKS_IN_FRONT: ReadonlySet<string> = new Set([
    "",
    ...CompilationWords.DECLARATION_BOUNDS,
    ")",
    "]",
    ":",
  ]);

  /** Marks that end a declarator, behind which a label stands */
  private static readonly DECLARATOR_ENDS: ReadonlySet<string> = new Set([
    ")",
    "]",
  ]);

  private static readonly WORD_CHARACTER = /\w/;

  /** How the last token the parser reads is spelled; "" at the header's start */
  private inFront = "";

  /** True behind the key of a tagged type and the attributes behind that key: where a tag stands */
  private isAtTag = false;

  /** How many brackets of an attribute behind a tagged type's key are open */
  private openAttributeBrackets = 0;

  /** Takes note of `token`, the next one the lexer gives; one that the parser does not read changes nothing */
  read(token: Token): void {
    if (token.channel !== Token.DEFAULT_CHANNEL) return;
    const spelling = token.text ?? "";
    this.inFront = spelling;
    if (this.openAttributeBrackets > 0 || (this.isAtTag && spelling === "(")) {
      this.openAttributeBrackets += AssemblyStart.bracketsOpenedBy(spelling);
      return;
    }
    this.isAtTag =
      CompilationWords.TYPE_KEYS.has(spelling) ||
      (this.isAtTag && CompilationWords.ATTRIBUTES.has(spelling));
  }

  /** True when a block of assembly may start at the word `asm` the lexer reads now */
  mayStartBlock(): boolean {
    return !this.isAtTag;
  }

  /** True when the word `asm` that ends in front of the next character of `characters` is the keyword */
  isKeyword(characters: CharStream): boolean {
    if (!this.canStandHere()) return false;
    const behindWord = CharactersAhead.pastBlanks(characters, 1);
    const behindQualifiers = AssemblyStart.pastQualifiers(
      characters,
      behindWord,
    );
    if (CharactersAhead.characterAt(characters, behindQualifiers) !== "(") {
      return false;
    }
    const behindBracket = CharactersAhead.pastBlanks(
      characters,
      behindQualifiers + 1,
    );
    const inBracket = CharactersAhead.characterAt(characters, behindBracket);
    if (inBracket === '"') return true;
    if (!AssemblyStart.WORD_CHARACTER.test(inBracket)) return false;
    return (
      behindQualifiers !== behindWord ||
      AssemblyStart.DECLARATOR_ENDS.has(this.inFront)
    );
  }

  /** True when assembly can stand behind the last token read */
  private canStandHere(): boolean {
    return AssemblyStart.WORD_CHARACTER.test(this.inFront.charAt(0))
      ? !CompilationWords.BEFORE_A_VALUE.has(this.inFront)
      : AssemblyStart.MARKS_IN_FRONT.has(this.inFront);
  }

  /** 1 for `(`, -1 for `)`, 0 for any other token */
  private static bracketsOpenedBy(spelling: string): number {
    if (spelling === "(") return 1;
    return spelling === ")" ? -1 : 0;
  }

  /**
   * The words of the grammar's rule `assemblyQualifier`, which is the one list
   * of them. Asked at an `asm` only, so that a lexer of a header with none
   * builds no table of the parser.
   */
  private static qualifiers(): ReadonlySet<string> {
    const grammar = CParser._ATN;
    const rule = grammar.ruleToStartState[CParser.RULE_assemblyQualifier]!;
    return new Set(
      grammar
        .nextTokens(rule)
        .toArray()
        .map((type) => CParser.literalNames[type]!.slice(1, -1)),
    );
  }

  /** Where the first character at or after `ahead` is that is in no qualifier and no blank behind one */
  private static pastQualifiers(characters: CharStream, ahead: number): number {
    const qualifiers = AssemblyStart.qualifiers();
    let at = ahead;
    for (;;) {
      const word = CharactersAhead.wordAt(characters, at);
      if (!qualifiers.has(word)) return at;
      at = CharactersAhead.pastBlanks(characters, at + word.length);
    }
  }
}

export default AssemblyStart;
