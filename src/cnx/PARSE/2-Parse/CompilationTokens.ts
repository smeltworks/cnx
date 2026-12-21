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
 * One token at a time: a directive line, a comment, a raw string (before
 * the name that is its prefix), a string or character literal, a number, a
 * name, a digraph, or a punctuator
 */
const TOKEN = new RegExp(
  [
    String.raw`^[ \t]*#[^\n]*`,
    String.raw`/\*[\s\S]*?\*/|//[^\n]*`,
    CTokenSource.RAW_STRING_LITERAL,
    String.raw`(?:u8|[uUL])?` + CTokenSource.STRING_LITERAL,
    String.raw`[uUL]?` + CTokenSource.CHARACTER_CONSTANT,
    CTokenSource.PP_NUMBER,
    String.raw`[A-Za-z_$][\w$]*`,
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

/** What closes each group: a bracket, or a template's arguments' `<` */
const CLOSER: ReadonlyMap<string, string> = new Map([
  ...BRACKET_CLOSER,
  ["<", ">"],
]);

/** What opens each group a closer closes */
const OPENER: ReadonlyMap<string, string> = new Map(
  [...CLOSER].map(([opener, closer]) => [closer, opener]),
);

/** What may follow the name a using-declaration declares: its `;`, the `,` before another, a pack's `...` */
const AFTER_A_USING_DECLARATOR = new Set([";", ",", "."]);

/**
 * Before a name, what may make it a declaration or another function's name:
 * a type's `*`, `&`, `&&` or `>`, an attribute's `]`, a qualifier, a
 * destructor's `~`
 */
const NOT_A_CALL_AFTER = new Set(["::", "~", ">", "*", "&", "&&", "]"]);

/**
 * ADR-015: the tokens of a C or C++ file as its build preprocessed it, each
 * with the file its line markers say it comes from, read by their place
 */
class CompilationTokens implements Iterable<ICompilationToken> {
  /** Each token's nearest `using` in its declaration, as `nearestUsing` reads it; null until first asked */
  private nearestUsings: Int32Array | null = null;

  private constructor(private readonly tokens: readonly ICompilationToken[]) {}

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
    for (const match of content.matchAll(TOKEN)) {
      const text = match[0];
      const marker = LineMarkers.of(text);
      if (marker !== null) {
        current = marker.file;
        continue;
      }
      // `#pragma`, `#ident`, or a comment a run asked to keep
      if (/^\s*#|^\/[/*]/.test(text)) continue;
      for (const spelled of CompilationTokens.spelledAs(text, inC)) {
        tokens.push({
          text: spelled,
          name: /^[A-Za-z_$]/.test(spelled),
          file: current,
        });
      }
    }
    return new CompilationTokens(tokens);
  }

  /** The tokens `text` stands for: the punctuators an alternative spelling spells, or itself */
  private static spelledAs(text: string, inC: boolean): readonly string[] {
    const punctuators =
      DIGRAPHS.get(text) ?? (inC ? undefined : OPERATOR_WORDS.get(text));
    if (punctuators === undefined) return [text];
    return [...punctuators.matchAll(PUNCTUATORS)].map((match) => match[0]);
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
   * last token's place when it never does
   */
  closing(open: number): number {
    const opener = this.text(open);
    const closer = CLOSER.get(opener) ?? opener;
    let depth = 0;
    for (let index = open; index < this.tokens.length; index++) {
      const text = this.text(index);
      if (text === opener) depth++;
      else if (text === closer && --depth === 0) return index;
    }
    return this.tokens.length - 1;
  }

  /**
   * Each `<` from `start` to `end` that a `>` closes before `end`, counted as
   * `closing` counts them: read in one pass, so a declaration whose many
   * initializers compare is read in time
   */
  anglesClosedBetween(start: number, end: number): ReadonlySet<number> {
    const closed = new Set<number>();
    const unclosed: number[] = [];
    for (let index = start; index < end; index++) {
      const text = this.text(index);
      if (text === "<") {
        unclosed.push(index);
      } else if (text === ">") {
        const opening = unclosed.pop();
        if (opening !== undefined) closed.add(opening);
      }
    }
    return closed;
  }

  /**
   * Where the group the `)`, `]`, `}` or `>` at `close` closes opens, or the
   * first token's place when it never does
   */
  opening(close: number): number {
    const closer = this.text(close);
    const opener = OPENER.get(closer) ?? closer;
    let depth = 0;
    for (let index = close; index >= 0; index--) {
      const text = this.text(index);
      if (text === closer) depth++;
      else if (text === opener && --depth === 0) return index;
    }
    return 0;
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
    return CompilationWords.BEFORE_AN_OPERAND.has(this.text(index));
  }

  /**
   * True when the name at `index` may be declared there, or be another
   * function's name than the one at file scope: after a name no operand
   * follows, as a type's is, or after one of NOT_A_CALL_AFTER, but not as
   * the name `::` alone qualifies
   */
  mayBeDeclared(index: number): boolean {
    const before = index - 1;
    if (this.isName(before)) return !this.beginsOperand(before);
    if (this.namesFileScope(index)) return false;
    return NOT_A_CALL_AFTER.has(this.text(before));
  }

  /** Where the token after the attributes from `start` is: `[[...]]`, `__attribute__((...))`, `alignas(...)` */
  pastAttributes(start: number): number {
    let index = start;
    for (;;) {
      const text = this.text(index);
      if (text === "[" && this.text(index + 1) === "[") {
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
