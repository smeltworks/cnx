import CTokenSource from "../../utils/CTokenSource";
import CompilationWords from "./CompilationWords";
import LineMarkers from "./preprocessor/LineMarkers";
import type ICompilationToken from "./types/ICompilationToken";

/**
 * A punctuator as this reader spells it: `::`, `->` and `&&` are one each,
 * since a name after one is no name of its own; any other mark is its own
 */
const PUNCTUATOR = String.raw`::|->|&&|\S`;

/**
 * A digraph, in either language. `<:` is none where `<::` comes before a
 * character other than `:` or `>`, as in C++'s `vector<::Item>`
 */
const DIGRAPH = String.raw`<%|%>|<:(?!:[^:>])|:>`;

/**
 * A universal character name (C11 6.4.3, C++ [lex.universal.char]) that
 * names its character by its number: `\u00c9`, `\U000000c9`, or C++23's
 * `\u{c9}`, each of which names `É`
 */
const NUMBERED_CHARACTER = String.raw`\\(?:u\{[0-9A-Fa-f]+\}|u[0-9A-Fa-f]{4}|U[0-9A-Fa-f]{8})`;

/** Each universal character name in a name that names its character by its number */
const NUMBERED_CHARACTERS = new RegExp(NUMBERED_CHARACTER, "g");

/** The number of Unicode's last character */
const LAST_CHARACTER = 0x10ffff;

/**
 * A character outside the basic set that a name may hold, as C and C++
 * read one: a universal character name, which names its character by its
 * number or, in C++23, by its Unicode name, as
 * `\N{LATIN CAPITAL LETTER E WITH ACUTE}` does, or such a character that is
 * no space, which outside a literal only a name holds
 */
const EXTENDED_CHARACTER = String.raw`(?:${NUMBERED_CHARACTER}|\\N\{[^}\n]+\}|[^\x00-\x7F\s])`;

/** The start of a name: a letter, `_`, GCC's `$`, or a character outside the basic set */
const NAME_START = String.raw`(?:[A-Za-z_$]|${EXTENDED_CHARACTER})`;

/**
 * A name: its start, and then letters, digits, `_`, `$` and characters
 * outside the basic set, read as runs of the basic ones between those
 */
const NAME = String.raw`${NAME_START}[\w$]*(?:${EXTENDED_CHARACTER}[\w$]*)*`;

/** The prefix that gives a string or a character its encoding */
const ENCODING_PREFIX = String.raw`(?:u8|[uUL])?`;

/**
 * One token at a time: a directive line, a comment, a raw string (before
 * the name that is its prefix), a string or character literal, a number, a
 * name, a digraph, or a punctuator
 */
const TOKEN = new RegExp(
  [
    String.raw`^[ \t]*#[^\n]*`,
    String.raw`/\*[\s\S]*?\*/|//[^\n]*`,
    CTokenSource.RAW_STRING_LITERAL,
    ENCODING_PREFIX + CTokenSource.STRING_LITERAL,
    ENCODING_PREFIX + CTokenSource.CHARACTER_CONSTANT,
    CTokenSource.PP_NUMBER,
    `(?<name>${NAME})`,
    DIGRAPH,
    PUNCTUATOR,
  ].join("|"),
  "gm",
);

/** Each punctuator in a text of punctuators */
const PUNCTUATORS = new RegExp(PUNCTUATOR, "g");

/** The punctuator each digraph spells */
const DIGRAPHS: ReadonlyMap<string, string> = new Map([
  ["<%", "{"],
  ["%>", "}"],
  ["<:", "["],
  [":>", "]"],
]);

/** The operator each of C++'s operator words spells; in C each is a name */
const OPERATOR_WORDS: ReadonlyMap<string, string> = new Map([
  ["and", "&&"],
  ["and_eq", "&="],
  ["bitand", "&"],
  ["bitor", "|"],
  ["compl", "~"],
  ["not", "!"],
  ["not_eq", "!="],
  ["or", "||"],
  ["or_eq", "|="],
  ["xor", "^"],
  ["xor_eq", "^="],
]);

/** What closes each bracket: a parenthesis, a square bracket, a brace */
const BRACKET_CLOSER: ReadonlyMap<string, string> = new Map([
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
]);

/** What closes a bracket */
const BRACKET_CLOSERS: ReadonlySet<string> = new Set(BRACKET_CLOSER.values());

/** What opens each bracket a closer closes */
const BRACKET_OPENER: ReadonlyMap<string, string> = new Map(
  [...BRACKET_CLOSER].map(([opener, closer]) => [closer, opener]),
);

/** In the `<` not yet closed that `anglesClosedBetween` keeps, the mark of a bracket opened since */
const BRACKET_MARK = -1;

/**
 * After a `<`, what spells a longer operator with it: `<<`, `<<=`, `<=`,
 * `<=>`. No template's arguments start with either.
 */
const AFTER_LESS_THAN_IN_LONGER_OPERATOR = new Set(["<", "="]);

/**
 * The start of a token that only begins an operand, and never follows
 * one: a name's, a number's, a string's, a character's
 */
const BEGINS_ONLY_AN_OPERAND = new RegExp(
  String.raw`^(?:${NAME_START}|[\d"']|\.\d)`,
);

/** What may follow the name a using-declaration declares: its `;`, the `,` before another, a pack's `...` */
const AFTER_A_USING_DECLARATOR = new Set([";", ",", "."]);

/**
 * Before a name, what may make it a declaration or another function's name:
 * a type's `>`, an attribute's `]`, a qualifier, a destructor's `~`. A
 * pointer's or a reference's mark may too, where it makes no operation.
 */
const NOT_A_CALL_AFTER = new Set(["::", "~", ">", "]"]);

/**
 * Before a pointer's or a reference's mark, what may come before a
 * declarator's: a comma before another, a parenthesis that groups one, a
 * type's body, a qualifier's `::`, template arguments' `>`, an attribute's
 * `]`, a label's `:`
 */
const BEFORE_A_DECLARATOR_MARK = new Set([",", "(", "}", "::", ">", "]", ":"]);

/**
 * Before a name, the operators that make it an operand, as `=` does in
 * `= ready && name(`; a name after anything else may start a declaration,
 * as one after `;` may
 */
const OPERATORS_BEFORE_A_VALUE = new Set([
  "=",
  "+",
  "-",
  "!",
  "~",
  "/",
  "%",
  "|",
  "^",
  "?",
  ".",
  "->",
  "[",
]);

/**
 * Before a parenthesis, what may end the name of a function whose parameter
 * list it opens: a grouped declarator's `)`, an attribute's `]`, template
 * arguments' `>`
 */
const BEFORE_A_PARAMETER_LIST = new Set([")", "]", ">"]);

/**
 * Words an operand follows that no declaration starts with: all but
 * `typename`, which names a type, and `__extension__`, which a GNU
 * declaration may start with
 */
const BEFORE_AN_OPERAND_ONLY = new Set(
  [...CompilationWords.BEFORE_AN_OPERAND].filter(
    (word) => word !== "typename" && word !== "__extension__",
  ),
);

/** Words whose parentheses hold a condition, and maybe a statement before it that may declare */
const CONDITION_WORDS = new Set(["if", "switch", "for", "while"]);

/** Words whose parentheses declare names: a handler's, a requirement's parameters */
const PARAMETER_WORDS = new Set(["catch", "requires"]);

/** The most tokens one symbol of an operator function's name spells, as `<<=` does */
const LONGEST_OPERATOR_SYMBOL = 3;

/**
 * The symbols of punctuators an operator function's name may end with,
 * each spelled by tokens that touch, as `<=` is by `<` and `=`
 */
const OPERATOR_SYMBOLS = new Set([
  "+",
  "-",
  "*",
  "/",
  "%",
  "^",
  "&",
  "|",
  "~",
  "!",
  "=",
  "<",
  ">",
  ",",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "^=",
  "&=",
  "|=",
  "<<",
  ">>",
  "<<=",
  ">>=",
  "==",
  "!=",
  "<=",
  ">=",
  "<=>",
  "&&",
  "||",
  "++",
  "--",
  "->",
  "->*",
]);

/**
 * The words an operator function's name may end with: an allocation
 * function's `new` and a deallocation function's `delete`, each with an
 * array's `[]` after it if any, and an awaiting's `co_await`
 */
const OPERATOR_NAME_WORDS = new Set(["new", "delete", "co_await"]);

/**
 * The brackets an operator function's name may end with, whose two tokens
 * spaces may part, as in `operator ( )`: the call operator's and the
 * subscript operator's
 */
const OPERATOR_BRACKETS: ReadonlyMap<string, string> = new Map([
  ["(", ")"],
  ["[", "]"],
]);

/** What the type a conversion function converts to holds besides its words: a qualifier's `::`, a pointer's or a reference's mark */
const CONVERSION_TYPE_MARKS = new Set([
  "::",
  ...CompilationWords.POINTER_MARKS,
]);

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
 * ADR-015: the tokens of a C or C++ file as its build preprocessed it, each
 * with the file its line markers say it comes from, read by their place
 */
class CompilationTokens implements Iterable<ICompilationToken> {
  /** Each token's nearest `using` in its declaration, as `nearestUsing` reads it; null until first asked */
  private nearestUsings: Int32Array | null = null;

  /** The names the compilation may give types, as `mayNameType` reads them; null until first asked */
  private typeNames: ReadonlySet<string> | null = null;

  /** The parentheses after each operator function's whole name, as `opensOperatorParameters` reads them; null until first asked */
  private operatorParameterLists: ReadonlySet<number> | null = null;

  private constructor(
    private readonly tokens: readonly ICompilationToken[],
    /** True for a C file's tokens, false for a C++ file's */
    readonly inC: boolean,
  ) {}

  /** True when `content` starts as a preprocessing run's output does: with a line marker */
  static isPreprocessed(content: string): boolean {
    return LineMarkers.of(content.trimStart().split("\n", 1)[0]) !== null;
  }

  /**
   * `content`, preprocessed with line markers, as tokens; `file` until a
   * marker names one. An alternative spelling is read as the punctuator it
   * spells: a digraph in either language, and in C++, where `inC` is false,
   * an operator word.
   */
  static of(content: string, file: string, inC: boolean): CompilationTokens {
    const tokens: ICompilationToken[] = [];
    let current = file;
    // Where the token before ends; none after an alternative spelling
    let previousEnd = -1;
    for (const match of content.matchAll(TOKEN)) {
      const text = match[0];
      const marker = LineMarkers.of(text);
      if (marker !== null) {
        current = marker.file;
        continue;
      }
      // `#pragma`, `#ident`, or a comment a run asked to keep
      if (/^\s*#|^\/[/*]/.test(text)) continue;
      const alternative = CompilationTokens.alternativeSpelling(text, inC);
      if (alternative === undefined) {
        const touches = match.index === previousEnd;
        tokens.push(CompilationTokens.tokenOf(match, touches, current));
        previousEnd = match.index + text.length;
        continue;
      }
      for (const [place, spelled] of alternative.entries()) {
        tokens.push({
          text: spelled,
          name: false,
          touchesPrevious: place > 0,
          file: current,
        });
      }
      previousEnd = -1;
    }
    return new CompilationTokens(tokens, inC);
  }

  /** The token `match` reads in `file`, which spells no other: a name, as `nameSpelledBy` reads it, or any other token as it is spelled */
  private static tokenOf(
    match: RegExpMatchArray,
    touchesPrevious: boolean,
    file: string,
  ): ICompilationToken {
    const name = match.groups?.name;
    return {
      text:
        name === undefined ? match[0] : CompilationTokens.nameSpelledBy(name),
      name: name !== undefined,
      touchesPrevious,
      file,
    };
  }

  /**
   * The name `spelling` spells, each universal character name in it that
   * names its character by its number read as that character, so that
   * `\U000000c9Board`, as GCC spells it, `\u00C9Board` and `ÉBoard`, as
   * clang spells it, are one name, as they are to a compiler. A number past
   * Unicode's last character names none, and is left as it is spelled, and
   * so is C++23's `\N{...}`, which names its character by its Unicode name,
   * which no table here reads.
   */
  private static nameSpelledBy(spelling: string): string {
    // The common name, read without a search
    if (!CompilationTokens.holdsUniversalCharacterName(spelling)) {
      return spelling;
    }
    return spelling.replaceAll(NUMBERED_CHARACTERS, (character) => {
      const digits = character.slice(2).replaceAll(/[{}]/g, "");
      const number = Number.parseInt(digits, 16);
      return number <= LAST_CHARACTER
        ? String.fromCodePoint(number)
        : character;
    });
  }

  /** True for the spelling of a name that holds a universal character name, each of which a `\` starts */
  private static holdsUniversalCharacterName(spelling: string): boolean {
    return spelling.includes("\\");
  }

  /** The punctuators the alternative spelling `text` spells, as `or` spells two `|`; undefined for any other token */
  private static alternativeSpelling(
    text: string,
    inC: boolean,
  ): readonly string[] | undefined {
    const punctuators =
      DIGRAPHS.get(text) ?? (inC ? undefined : OPERATOR_WORDS.get(text));
    return punctuators === undefined
      ? undefined
      : [...punctuators.matchAll(PUNCTUATORS)].map((match) => match[0]);
  }

  get length(): number {
    return this.tokens.length;
  }

  [Symbol.iterator](): Iterator<ICompilationToken> {
    return this.tokens[Symbol.iterator]();
  }

  /** The text of the token at `index`, or "" past either end */
  text(index: number): string {
    return this.tokens[index]?.text ?? "";
  }

  /**
   * The word at `index` as its file's language keeps it: its text, but none
   * for a word only C++ keeps, as `new` is, in C, which leaves it to names
   */
  word(index: number): string {
    const text = this.text(index);
    return this.inC && CompilationWords.CPP_ONLY_WORDS.has(text) ? "" : text;
  }

  /** True for the string at `index` that names a linkage, as `"C"` does after `extern` */
  namesLinkage(index: number): boolean {
    return (
      this.text(index - 1) === "extern" && this.text(index).startsWith('"')
    );
  }

  /** True for a name at `index`: a keyword or an identifier */
  isName(index: number): boolean {
    return this.tokens[index]?.name === true;
  }

  /** The file the token at `index` comes from */
  fileOf(index: number): string {
    return this.tokens[index].file;
  }

  /**
   * Where the group the `(`, `[`, `{` or `<` at `open` opens closes, or the
   * last token's place when it never does. A template's arguments close as
   * C++ reads them: at the first `>` that no bracket in them holds, for a
   * `<` or `>` in parentheses, brackets or braces compares
   */
  closing(open: number): number {
    const opener = this.text(open);
    if (opener === "<") return this.templateArgumentsClosing(open);
    const closer = BRACKET_CLOSER.get(opener);
    let depth = 0;
    for (let index = open; index < this.tokens.length; index++) {
      const text = this.text(index);
      if (text === opener) depth++;
      else if (text === closer && --depth === 0) return index;
    }
    return this.tokens.length - 1;
  }

  /**
   * Where the template arguments whose `<` is at `open` close: at the `>`
   * that closes as many `<` as opened from there, past each group a bracket
   * opens, whose `<` and `>` compare; the last token's place where a bracket
   * that opened before them closes first, or nothing closes them
   */
  private templateArgumentsClosing(open: number): number {
    let depth = 0;
    let index = open;
    while (index < this.tokens.length && !this.closesBracket(index)) {
      const text = this.text(index);
      if (text === "<") depth++;
      else if (text === ">" && --depth === 0) return index;
      index = this.pastGroupOrToken(index);
    }
    return this.tokens.length - 1;
  }

  /**
   * Each `<` from `start` to `end` that a `>` closes before `end`, as
   * `closing` closes them: read in one pass, so a declaration whose many
   * initializers compare is read in time
   */
  anglesClosedBetween(start: number, end: number): ReadonlySet<number> {
    const closed = new Set<number>();
    // Each `<` not yet closed, with a mark for each bracket opened since, innermost last
    const unclosed: number[] = [];
    for (let index = start; index < end; index++) {
      const text = this.text(index);
      if (text === "<") {
        unclosed.push(index);
      } else if (this.opensBracket(index)) {
        unclosed.push(BRACKET_MARK);
      } else if (this.closesBracket(index)) {
        CompilationTokens.dropGroup(unclosed);
      } else if (text === ">") {
        const innermost = unclosed.at(-1);
        if (innermost !== undefined && innermost !== BRACKET_MARK) {
          closed.add(innermost);
          unclosed.pop();
        }
      }
    }
    return closed;
  }

  /**
   * Whether the `<` at `open` may open a template's arguments, as what
   * follows it before `end` tells. In C, where no template is, it never
   * does, nor in C++ where it spells a longer operator with the token after
   * it. Any other may where a `>` follows it before its statement's `;` or
   * the bracket that closes its group, outside each group opened since,
   * since a template's arguments close there; where none does, it compares
   * or shifts. A `>` closes none where what follows it only begins an
   * operand, as `0` does in `n < max && n > 0`: a template's arguments are
   * an operand's, which no other follows.
   */
  mayOpenTemplateArguments(open: number, end: number): boolean {
    if (
      this.inC ||
      AFTER_LESS_THAN_IN_LONGER_OPERATOR.has(this.text(open + 1))
    ) {
      return false;
    }
    let greater = this.endOfPart(open + 1, end, ">");
    while (
      this.isGreaterBefore(greater, end) &&
      !this.mayFollowOperand(greater + 1)
    ) {
      greater = this.endOfPart(greater + 1, end, ">");
    }
    return this.isGreaterBefore(greater, end);
  }

  /** True for a `>` at `index`, before `end` */
  private isGreaterBefore(index: number, end: number): boolean {
    return index < end && this.text(index) === ">";
  }

  /**
   * True for the token at `index` that may follow an operand: an operator,
   * a bracket, a separator. A name and a literal only begin one, and so do
   * `~` and a `!` that spells no `!=`.
   */
  private mayFollowOperand(index: number): boolean {
    const text = this.text(index);
    if (text === "!") return this.text(index + 1) === "=";
    return text !== "~" && !BEGINS_ONLY_AN_OPERAND.test(text);
  }

  /**
   * Where the part of a statement from `from` ends, before `end`: at its
   * `;`, or at the bracket that closes the group it is in, past each group
   * opened since; or sooner, at the first `stop` outside those groups
   */
  endOfPart(from: number, end: number, stop?: string): number {
    let index = from;
    while (
      index < end &&
      !this.closesBracket(index) &&
      this.text(index) !== ";" &&
      this.text(index) !== stop
    ) {
      index = this.pastGroupOrToken(index);
    }
    return index;
  }

  /**
   * Drops from `unclosed` the `<` of the group a bracket closes, which no
   * `>` past its close closes, and the bracket's own mark; where the
   * bracket opened before them all, every `<`
   */
  private static dropGroup(unclosed: number[]): void {
    let innermost = unclosed.pop();
    while (innermost !== undefined && innermost !== BRACKET_MARK) {
      innermost = unclosed.pop();
    }
  }

  /**
   * Where the group the `)`, `]`, `}` or `>` at `close` closes opens, or the
   * first token's place when it never does. A template's arguments open as
   * `closing` closes them.
   */
  opening(close: number): number {
    const closer = this.text(close);
    if (closer === ">") return this.templateArgumentsOpening(close);
    const opener = BRACKET_OPENER.get(closer);
    let depth = 0;
    for (let index = close; index >= 0; index--) {
      const text = this.text(index);
      if (text === closer) depth++;
      else if (text === opener && --depth === 0) return index;
    }
    return 0;
  }

  /**
   * Where the template arguments whose last `>` is at `close` open, read
   * back as `templateArgumentsClosing` reads forward; the first token's
   * place where a bracket that closes after them opens first, or nothing
   * opens them
   */
  private templateArgumentsOpening(close: number): number {
    let depth = 0;
    let index = close;
    while (index >= 0 && !this.opensBracket(index)) {
      const text = this.text(index);
      if (text === ">") depth++;
      else if (text === "<" && --depth === 0) return index;
      index = this.closesBracket(index) ? this.opening(index) - 1 : index - 1;
    }
    return 0;
  }

  /**
   * Where the token past the one at `index` is: past the group a `(`, `[`
   * or `{` there opens, as reading past a bracket's contents steps
   */
  pastGroupOrToken(index: number): number {
    return this.opensBracket(index) ? this.closing(index) + 1 : index + 1;
  }

  /** True for a `(`, `[` or `{` at `index`: a bracket that opens a group */
  opensBracket(index: number): boolean {
    return BRACKET_CLOSER.has(this.text(index));
  }

  /** True for a `)`, `]` or `}` at `index`: a bracket that closes a group */
  closesBracket(index: number): boolean {
    return BRACKET_CLOSERS.has(this.text(index));
  }

  /** True when each `(`, `[` and `{` closes, innermost first, as only text a compiler accepts does */
  isBalanced(): boolean {
    const open: string[] = [];
    for (let index = 0; index < this.tokens.length; index++) {
      const closer = BRACKET_CLOSER.get(this.text(index));
      if (closer !== undefined) open.push(closer);
      else if (this.closesBracket(index) && open.pop() !== this.text(index)) {
        return false;
      }
    }
    return open.length === 0;
  }

  /**
   * True for a `<` at `index` after a name, which opens a template's
   * arguments; after an operator's name, as in `operator<`, it is the name's
   */
  opensTemplateArguments(index: number): boolean {
    const before = index - 1;
    return (
      this.text(index) === "<" &&
      this.isName(before) &&
      this.text(before) !== "operator"
    );
  }

  /** Where the token after the name at `index` is, past the template arguments after it if any */
  pastName(index: number): number {
    const after = index + 1;
    return this.opensTemplateArguments(after) ? this.closing(after) + 1 : after;
  }

  /** Where the token after the `...` at `index` is, each of whose dots is a token; `index` where no `.` is */
  pastEllipsis(index: number): number {
    let past = index;
    while (this.text(past) === ".") past++;
    return past;
  }

  /**
   * True for the name at `index` where the compilation may give it a type:
   * one the implementation reserves, or one `readTypeNames` reads. A name
   * neither is names no type anywhere in the compilation, so a statement it
   * starts is no declaration, as `blink(pin), setup();` is none where only
   * a function is named `blink`.
   */
  mayNameType(index: number): boolean {
    const name = this.text(index);
    this.typeNames ??= this.readTypeNames();
    return RESERVED_NAME.test(name) || this.typeNames.has(name);
  }

  /**
   * True for the word at `index` that may spell a type, or start a
   * declaration before one: a word of a specifier, a qualifier, or a
   * type, as `unsigned` and `decltype` are, or a name the compilation may
   * give a type; but no word only an operand follows, as `sizeof`
   */
  maySpellType(index: number): boolean {
    const word = this.word(index);
    if (BEFORE_AN_OPERAND_ONLY.has(word)) return false;
    return (
      !this.canNameDeclarator(index) ||
      CompilationWords.TYPE_OPERATORS.has(word) ||
      this.mayNameType(index)
    );
  }

  /** True for a name at `index` that no keyword spells: no specifier's, qualifier's, or type's */
  canNameDeclarator(index: number): boolean {
    const word = this.word(index);
    return (
      this.isName(index) &&
      !CompilationWords.NAMING_NOTHING.has(word) &&
      !CompilationWords.TYPE_ONLY.has(word)
    );
  }

  /**
   * ADR-015: the names the compilation may give types, read with no scope
   * from each declaration that may give one: each word of a typedef and of
   * a template's head, past the braces in them, and the word after one of
   * BEFORE_A_TYPE_NAME, past its attributes. A file that imports a module
   * may give any name a type, and so may a file with a name that holds a
   * character no reading here reads, which may be another spelling of a
   * name a declaration gives a type; so the text of each of its tokens is
   * read, which each name it may ask about has. A lambda's template head is
   * not read, since no lambda's body is.
   */
  private readTypeNames(): ReadonlySet<string> {
    const names = new Set<string>();
    for (let index = 0; index < this.tokens.length; index++) {
      const text = this.text(index);
      if (text === "import" || this.holdsUnreadCharacter(index)) {
        return new Set(this.tokens.map((token) => token.text));
      }
      if (text === "typedef") {
        const end = this.endOfPart(index + 1, this.tokens.length);
        this.addWordsBetween(index + 1, end, names);
      } else if (text === "template" && this.text(index + 1) === "<") {
        this.addWordsBetween(index + 2, this.closing(index + 1), names);
      } else if (BEFORE_A_TYPE_NAME.has(text)) {
        names.add(this.text(this.pastAttributes(index + 1)));
      }
    }
    return names;
  }

  /**
   * True for the name at `index` that still holds a universal character
   * name, one `nameSpelledBy` reads as no character, as C++23's `\N{...}`:
   * which other spellings name what it names, no reading here tells
   */
  private holdsUnreadCharacter(index: number): boolean {
    return (
      this.isName(index) &&
      CompilationTokens.holdsUniversalCharacterName(this.text(index))
    );
  }

  /**
   * The text of each token from `from` to `to`, `to`'s excluded, into
   * `words`, but those in braces, which a type's body has: its members'
   * names are no type's, and any type it declares is read where it is
   */
  private addWordsBetween(from: number, to: number, words: Set<string>): void {
    let index = from;
    while (index < to) {
      words.add(this.text(index));
      index = this.text(index) === "{" ? this.closing(index) + 1 : index + 1;
    }
  }

  /**
   * Where the token after the whole name the word `operator` at `keyword`
   * starts is: past the longest symbol the punctuator after the word spells
   * with those that touch it, as C++ reads the longest punctuator it can,
   * so `operator==` ends before `&&`, and `operator|` before a `||` a space
   * parts from it; past a word, as `new` is, and the `[]` after it that
   * names an array's; past the call's or the subscript's brackets; past a
   * literal operator's suffix; past the type a conversion function converts
   * to; and past the word alone in C, which has no operator functions and
   * may name a function `operator`, or where none of these follows it
   */
  pastOperatorName(keyword: number): number {
    const first = keyword + 1;
    if (this.inC) return first;
    const text = this.text(first);
    if (OPERATOR_NAME_WORDS.has(text)) return this.pastEmptyBrackets(first + 1);
    if (OPERATOR_BRACKETS.get(text) === this.text(first + 1)) return first + 2;
    if (text === '""') return first + 2;
    if (this.isName(first) || text === "::") {
      return this.pastConversionType(first);
    }
    return this.pastOperatorSymbol(first);
  }

  /**
   * Where the parentheses that directly follow the whole name of the
   * operator function the word `operator` at `keyword` starts are, past
   * the name's template arguments and attributes: its parameters', or a
   * call's arguments; -1 where other tokens follow the name, as `||` does
   * in `&Board::operator+ || ready`. The name ends as `pastOperatorName`
   * reads it: at `operator<<` in `board.operator<<(level) > (limit)`, and
   * at `operator<` in `operator< <Lamp>(`, whose template's arguments come
   * before its parameters.
   */
  operatorParametersAt(keyword: number): number {
    const parameters = this.pastAttributes(
      this.pastTemplateArguments(this.pastOperatorName(keyword)),
    );
    return this.text(parameters) === "(" ? parameters : -1;
  }

  /**
   * Where the token after the longest symbol of an operator that the
   * punctuator at `first` spells with those that touch it is, as C++ reads
   * the longest punctuator it can: past `==` in `operator== &&`, and past
   * `|` in `operator| ||`; `first` where it spells none
   */
  private pastOperatorSymbol(first: number): number {
    let end = first;
    let spelled = "";
    for (let index = first; index < first + LONGEST_OPERATOR_SYMBOL; index++) {
      if (index > first && !this.touchesPrevious(index)) break;
      spelled += this.text(index);
      if (OPERATOR_SYMBOLS.has(spelled)) end = index + 1;
    }
    return end;
  }

  /** Where the token after the `[]` at `index` is, which an array's allocation or deallocation function's name ends with; `index` where none is */
  private pastEmptyBrackets(index: number): number {
    return this.text(index) === "[" && this.text(index + 1) === "]"
      ? index + 2
      : index;
  }

  /** True for the token at `index` that touches the one before it, as `ICompilationToken.touchesPrevious` reads it */
  private touchesPrevious(index: number): boolean {
    return this.tokens[index]?.touchesPrevious === true;
  }

  /**
   * Where the token after the type a conversion function converts to is,
   * the type from `start`: its words, each past its template arguments,
   * the operands of the words that give a type, the `::` of its
   * qualifiers, the marks of a pointer or a reference, and attributes
   * between them, as in `operator const char*`. The type takes all the
   * tokens it can, as C++ reads it: `&&` after `operator bool` is a
   * reference's mark.
   */
  private pastConversionType(start: number): number {
    let index = start;
    for (;;) {
      index = this.pastAttributes(index);
      const text = this.text(index);
      if (CompilationWords.TYPE_OPERATORS.has(text)) {
        index = this.pastOperand(index);
      } else if (this.isName(index)) {
        index = this.pastName(index);
      } else if (CONVERSION_TYPE_MARKS.has(text)) {
        index++;
      } else {
        return index;
      }
    }
  }

  /** Where the token after the word at `index` is, past the parenthesized operand it has if any */
  pastOperand(index: number): number {
    const operand = index + 1;
    return this.text(operand) === "(" ? this.closing(operand) + 1 : operand;
  }

  /** Where the token after the template arguments a `<` at `index` may open is; `index` where none may open there */
  private pastTemplateArguments(index: number): number {
    return this.text(index) === "<" &&
      this.mayOpenTemplateArguments(index, this.tokens.length)
      ? this.closing(index) + 1
      : index;
  }

  /** True for the two `|` from `index` that spell `||`, which this reader keeps apart */
  spellsOr(index: number): boolean {
    return this.text(index) === "|" && this.text(index + 1) === "|";
  }

  /** True for a name after `.` or `->`: a member's, whatever object it is of */
  namesMember(index: number): boolean {
    const before = this.beforeName(index);
    return before === "." || before === "->";
  }

  /** True for a name after `::`: one a class's or a namespace's scope gives, or the file's */
  isQualified(index: number): boolean {
    return this.beforeName(index) === "::";
  }

  /** True for a word at `index` that an operand follows, such as `return`: a name after it is in an expression */
  beginsOperand(index: number): boolean {
    return CompilationWords.BEFORE_AN_OPERAND.has(this.word(index));
  }

  /**
   * True when the name at `index` may be declared there, or be another
   * function's name than the one at file scope: after a name no operand
   * follows, as a type's is; after a pointer's or a reference's mark that
   * makes no operation, as `&` in `Board &name(` makes none and `&&` in
   * `return ready && name(` makes one; or after one of NOT_A_CALL_AFTER;
   * but not as the name `::` alone qualifies
   */
  mayBeDeclared(index: number): boolean {
    const before = index - 1;
    if (this.isName(before)) return !this.beginsOperand(before);
    if (this.namesFileScope(index)) return false;
    if (CompilationWords.POINTER_MARKS.has(this.text(before))) {
      return !this.operatesAt(before);
    }
    return NOT_A_CALL_AFTER.has(this.text(before));
  }

  /**
   * Where the attributes that end right before `end` start: words like
   * `__attribute__` with their parentheses, as `__attribute__((cold))` has
   * at the start of a nested declarator, and `[[...]]`, as `[[gnu::cold]]`
   * has between a declaration's type and its declarator; `end` where none
   * end there. An alignment is none: none comes right before a declarator.
   */
  attributesStartBefore(end: number): number {
    let start = end;
    let attribute = this.attributeEndingAt(start - 1);
    while (attribute >= 0) {
      start = attribute;
      attribute = this.attributeEndingAt(start - 1);
    }
    return start;
  }

  /**
   * Where the attribute whose last token is at `last` starts: a `[[...]]`,
   * or a word like `__attribute__` with its parentheses; -1 where none ends
   * there
   */
  private attributeEndingAt(last: number): number {
    const text = this.text(last);
    if (text === "]") {
      const open = this.opening(last);
      return this.opensAttribute(open) ? open : -1;
    }
    if (text !== ")") return -1;
    const word = this.opening(last) - 1;
    return CompilationWords.ATTRIBUTES.has(this.text(word)) ? word : -1;
  }

  /** True for the `[[` at `index`, which opens an attribute */
  opensAttribute(index: number): boolean {
    return this.text(index) === "[" && this.text(index + 1) === "[";
  }

  /**
   * True for the token at `index` that, past a brace's close, only a
   * declaration starts with: a name, the global scope's `::`, a
   * destructor's `~` or an attribute's `[[`, none of which an expression
   * goes on with, as C++'s operator words are read as the operators they
   * spell
   */
  startsDeclaration(index: number): boolean {
    const text = this.text(index);
    return (
      this.isName(index) ||
      text === "::" ||
      text === "~" ||
      this.opensAttribute(index)
    );
  }

  /** Where the token after the attributes from `start` is: `[[...]]`, `__attribute__((...))`, `alignas(...)` */
  pastAttributes(start: number): number {
    let index = start;
    for (;;) {
      const text = this.text(index);
      if (this.opensAttribute(index)) {
        index = this.closing(index) + 1;
      } else if (
        CompilationWords.NOT_DECLARING.has(text) &&
        this.text(index + 1) === "("
      ) {
        index = this.closing(index + 1) + 1;
      } else {
        return index;
      }
    }
  }

  /**
   * True for the `&` or `&&` at `index` in C, which has no references, so
   * that it operates there, and marks no declarator: as in
   * `ready & setup();`, which calls `setup`
   */
  isReferenceMarkInC(index: number): boolean {
    return this.inC && CompilationWords.REFERENCE_MARKS.has(this.text(index));
  }

  /**
   * True for the pointer's or reference's mark at `mark` that an operation
   * makes: one after an operand, as `&&` in `return ready && name(`, or one
   * an operand starts with, as `*` in `return *name(`; and each `&` and
   * `&&` in C, which has no references. A mark that may follow a type, as
   * `&` in `Board &name(`, makes none.
   */
  private operatesAt(mark: number): boolean {
    if (this.isReferenceMarkInC(mark)) return true;
    const before = mark - 1;
    const text = this.text(before);
    if (CompilationWords.POINTER_MARKS.has(text)) {
      return this.operatesAt(before);
    }
    if (this.isName(before)) return this.isInExpression(before);
    if (text === ")") return this.closesOperand(before);
    return !BEFORE_A_DECLARATOR_MARK.has(text);
  }

  /**
   * True for the name at `index` that is in an expression: a word an
   * operand follows, as `return` and `else` are, a value, or a name that
   * spells no type, as `ready` in `ready && name(` spells none where no
   * declaration in the compilation gives `ready` a type
   */
  private isInExpression(index: number): boolean {
    return (
      this.beginsOperand(index) ||
      this.namesValue(index) ||
      this.spellsNoType(index)
    );
  }

  /**
   * True for the name at `index` that spells no type, so that no
   * declaration starts with it: one no keyword spells and no declaration
   * in the compilation gives a type, as `mayNameType` reads it. A name a
   * qualifier qualifies may spell one though no declaration names it, as
   * `T::type` may where `T` is a template's parameter.
   */
  private spellsNoType(index: number): boolean {
    return !this.isQualified(index) && !this.maySpellType(index);
  }

  /**
   * True for the `)` at `close` that closes an operand: a parenthesized
   * expression or a cast's type, as `(gain)` is, a call or the like in an
   * expression, as `scale(gain)` is in `return scale(gain) * name(`, or an
   * operator function's parameters, as in `board.operator()() * name(`,
   * where a mark operates on the call or is a ref-qualifier, which no
   * declarator follows either; not a type's, as `decltype(gain)` is before
   * `* name(`
   */
  private closesOperand(close: number): boolean {
    const open = this.opening(close);
    if (this.opensOperatorParameters(open)) return true;
    const before = open - 1;
    if (this.isName(before)) return this.isInExpression(before);
    return !BEFORE_A_PARAMETER_LIST.has(this.text(before));
  }

  /**
   * True for the name at `index` that names a value: one after an operator,
   * after a word a value follows, or in a condition's or a call's
   * parentheses. A name that may start a declaration, as a type's may, names
   * none.
   */
  private namesValue(index: number): boolean {
    const before = this.qualifiedNameStart(index) - 1;
    const text = this.text(before);
    if (CompilationWords.POINTER_MARKS.has(text)) {
      return this.operatesAt(before);
    }
    if (this.isName(before)) return CompilationWords.BEFORE_A_VALUE.has(text);
    if (text === "(") return this.holdsOperands(before);
    return OPERATORS_BEFORE_A_VALUE.has(text);
  }

  /**
   * Where the name at `index` starts with the qualifiers before it, as
   * `vendor::ready` does at `vendor`; at the first `::` no name gives, as
   * `::ready` starts, and `Pick<int>::type`'s qualifier, which is a type's
   */
  private qualifiedNameStart(index: number): number {
    let start = index;
    while (this.text(start - 1) === "::") {
      const qualifier = start - 2;
      if (!this.isName(qualifier) || this.beginsOperand(qualifier)) {
        return start - 1;
      }
      start = qualifier;
    }
    return start;
  }

  /**
   * True for the parentheses at `open` that hold operands: a condition, as
   * `if`'s do, the arguments of a call, or a parenthesized expression; not a
   * declarator's parameters, nor a statement before a condition that may
   * declare, as in `if (Board &name(); ready)`
   */
  private holdsOperands(open: number): boolean {
    const before = open - 1;
    const word = this.word(before);
    if (CONDITION_WORDS.has(word)) return !this.endsStatementWithin(open);
    if (this.opensOperatorParameters(open)) return false;
    if (this.isName(before)) {
      return !PARAMETER_WORDS.has(word) && !this.mayBeDeclared(before);
    }
    return !BEFORE_A_PARAMETER_LIST.has(word);
  }

  /** True for the parentheses at `open` that end a statement within them, as an init-statement's `;` does */
  private endsStatementWithin(open: number): boolean {
    const close = this.closing(open);
    let index = open + 1;
    while (index < close) {
      if (this.text(index) === ";") return true;
      index = this.pastGroupOrToken(index);
    }
    return false;
  }

  /**
   * True for the `(` at `open` that opens an operator function's
   * parameters, right after its whole name, as in `operator==(`; the
   * parentheses after each `operator` are read in one pass, when first
   * asked
   */
  private opensOperatorParameters(open: number): boolean {
    this.operatorParameterLists ??= this.readOperatorParameterLists();
    return this.operatorParameterLists.has(open);
  }

  /** The parentheses right after each operator function's whole name, and -1 for each name none follow, which no `(` is at */
  private readOperatorParameterLists(): ReadonlySet<number> {
    const lists = new Set<number>();
    for (let index = 0; index < this.tokens.length; index++) {
      if (this.word(index) === "operator") {
        lists.add(this.operatorParametersAt(index));
      }
    }
    return lists;
  }

  /**
   * True for a name `::` alone qualifies, as in `::name`, which is the
   * function at file scope itself: no name or template's arguments before
   * the `::` qualify it
   */
  private namesFileScope(index: number): boolean {
    if (this.text(index - 1) !== "::") return false;
    const before = index - 2;
    if (this.isName(before)) return this.beginsOperand(before);
    return this.text(before) !== ">";
  }

  /**
   * True for the name a using-declaration declares, as `name` in
   * `using ::name;` and in `using vendor::name, ::other;`: a qualified name
   * that ends a declarator, in a declaration that `using` starts and that
   * declares no alias and names no namespace
   */
  declaresInUsing(index: number): boolean {
    const endsDeclarator =
      this.text(index - 1) === "::" &&
      AFTER_A_USING_DECLARATOR.has(this.text(index + 1));
    if (!endsDeclarator) return false;
    const keyword = this.nearestUsing(index - 2);
    return (
      keyword >= 0 &&
      this.text(keyword + 1) !== "namespace" &&
      this.text(keyword + 2) !== "="
    );
  }

  /**
   * The `using` at `index` or nearest before it in the declaration `index`
   * is in, or -1: each token's is read in one pass, when first asked, so a
   * declaration that names many functions at file scope is read in time
   */
  private nearestUsing(index: number): number {
    if (index < 0) return -1;
    this.nearestUsings ??= this.readNearestUsings();
    return this.nearestUsings[index];
  }

  /** For each token, the `using` at it or nearest before it that no declaration's bound follows, or -1 */
  private readNearestUsings(): Int32Array {
    const nearest = new Int32Array(this.tokens.length);
    let keyword = -1;
    for (let index = 0; index < this.tokens.length; index++) {
      const text = this.text(index);
      if (CompilationWords.DECLARATION_BOUNDS.has(text)) keyword = -1;
      else if (text === "using") keyword = index;
      nearest[index] = keyword;
    }
    return nearest;
  }

  /** What comes before the name at `index`, past a `template` that says it names a template */
  private beforeName(index: number): string {
    const before = this.text(index - 1);
    return before === "template" ? this.text(index - 2) : before;
  }
}

export default CompilationTokens;
