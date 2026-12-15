import type ICompilationToken from "./types/ICompilationToken";
import type IFrameworkCall from "./types/IFrameworkCall";
import type IFrameworkCaller from "./types/IFrameworkCaller";
import type IFrameworkCalls from "./types/IFrameworkCalls";

/** Words whose parenthesized operand is no declarator */
const ATTRIBUTE_WORDS = new Set([
  "__attribute__",
  "__attribute",
  "__declspec",
  "alignas",
  "_Alignas",
  "__asm__",
  "__asm",
  "asm",
]);

/** Words that make a declaration at file scope no plain function's declaration */
const NOT_PLAIN = new Set([
  "typedef",
  "static",
  "inline",
  "__inline",
  "__inline__",
  "constexpr",
  "consteval",
  "using",
  "friend",
  "operator",
  "template",
  "=",
]);

/** What keeps a head with a body from being a function's definition that is read */
const NOT_READ = new Set(["template", "operator", "try", "="]);

/** Before a declarator, what makes it no name at file scope */
const QUALIFIED_BEFORE = new Set(["::", "~", ",", "(", ".", "->"]);

/** Words after which a name is in an expression, not a declaration */
const EXPRESSION_WORDS = new Set([
  "return",
  "else",
  "do",
  "throw",
  "case",
  "co_await",
  "co_yield",
  "co_return",
  "sizeof",
  "new",
  "delete",
]);

/**
 * Before a name, what may make it a declaration or another function's name:
 * a type's `*`, `&`, `&&` or `>`, a qualifier, a destructor
 */
const NOT_A_CALL_AFTER = new Set(["::", "~", ">", "*", "&", "&&", "]"]);

/** Words a name follows in an expression, so a name and one of them in a row may be no declaration */
const BEFORE_AN_OPERAND = new Set([
  "sizeof",
  "alignof",
  "new",
  "delete",
  "throw",
  "co_await",
  "co_yield",
  "not",
  "compl",
  "typename",
  "template",
  "operator",
]);

/** Operators spelled as words */
const OPERATOR_WORDS = new Set([
  "and",
  "and_eq",
  "bitand",
  "bitor",
  "not_eq",
  "or",
  "or_eq",
  "xor",
  "xor_eq",
]);

/** Words and marks that name or qualify a type, and are no value */
const TYPE_ONLY = new Set([
  "void",
  "bool",
  "_Bool",
  "char",
  "char8_t",
  "char16_t",
  "char32_t",
  "wchar_t",
  "short",
  "int",
  "long",
  "signed",
  "unsigned",
  "float",
  "double",
  "const",
  "volatile",
  "*",
  "&",
  "&&",
]);

/** What opens a group a parameter's own words are outside of, `<` included */
const GROUP_CLOSER: ReadonlyMap<string, string> = new Map([
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
  ["<", ">"],
]);

/** What a statement of a body starts after */
const STATEMENT_START_AFTER = new Set(["{", ";", "}"]);

const CLOSER: ReadonlyMap<string, string> = new Map([
  ["(", ")"],
  ["[", "]"],
  ["{", "}"],
]);

const CLOSERS = new Set(CLOSER.values());

/**
 * ADR-015: what a C or C++ compilation calls of the names the program's
 * functions may have, read from its tokens as its build preprocessed them.
 *
 * A call is read where the compilation can mean only a function at file scope
 * by the name: an unqualified call in the body of a function defined at file
 * scope, or in a linkage block there, of a name the compilation declares
 * nowhere else than as such a function. Every other use of the name -- a
 * value, a declaration of something else, a use inside a namespace, a class
 * or an initializer, a call from a body a `goto` runs through -- is
 * unfollowed, and so is any use in the compilation of a name it defines or
 * declares as anything but a plain function.
 */
class FrameworkCallScan {
  private readonly callers: IFrameworkCaller[] = [];

  /** Names the compilation may mean another function by: none of its calls of one is read */
  private readonly unitUnfollowed = new Set<string>();

  private readonly unfollowed = new Set<string>();

  private constructor(
    private readonly tokens: readonly ICompilationToken[],
    private readonly isCandidate: (name: string) => boolean,
  ) {}

  /** What `tokens` call of each name `isCandidate` accepts */
  static of(
    tokens: readonly ICompilationToken[],
    isCandidate: (name: string) => boolean,
  ): IFrameworkCalls {
    const scan = new FrameworkCallScan(tokens, isCandidate);
    // Text no compiler accepts says nothing about what it calls
    if (FrameworkCallScan.balanced(tokens)) scan.unit();
    else scan.unread(0, tokens.length);
    const callers = scan.callers
      .map((caller) => ({
        ...caller,
        calls: caller.calls.filter(
          (call) => !scan.unitUnfollowed.has(call.callee),
        ),
      }))
      .filter((caller) => caller.calls.length > 0);
    const unfollowed = new Set([...scan.unfollowed, ...scan.unitUnfollowed]);
    return {
      callers,
      unfollowed: [...unfollowed].sort((a, b) => a.localeCompare(b)),
    };
  }

  /** True when each `(`, `[` and `{` closes, innermost first */
  private static balanced(tokens: readonly ICompilationToken[]): boolean {
    const open: string[] = [];
    for (const token of tokens) {
      const closer = CLOSER.get(token.text);
      if (closer !== undefined) open.push(closer);
      else if (CLOSERS.has(token.text) && open.pop() !== token.text) {
        return false;
      }
    }
    return open.length === 0;
  }

  private text(index: number): string {
    return this.tokens[index]?.text ?? "";
  }

  /** Each declaration at file scope, a linkage block's included */
  private unit(): void {
    let index = 0;
    while (index < this.tokens.length) {
      const text = this.text(index);
      // A stray `;`, or the end of a linkage block
      if (text === ";" || text === "}") index++;
      else index = this.declaration(index);
    }
  }

  /** One declaration from `start`; where the next one starts */
  private declaration(start: number): number {
    if (
      this.text(start) === "extern" &&
      this.text(start + 1).startsWith('"') &&
      this.text(start + 2) === "{"
    ) {
      return start + 3; // A linkage block's declarations are at file scope
    }
    const end = this.headEnd(start);
    const stop = this.text(end);
    if (stop !== "{") {
      this.declared(start, end);
      return stop === ";" ? end + 1 : end;
    }
    const close = this.closing(end);
    const name = this.definedName(start, end);
    if (name === null) this.unread(start, close + 1);
    else this.definition(start, name, end, close);
    return close + 1;
  }

  /** Where a head ends: its `;` or `{` outside parentheses and brackets, or a `}` */
  private headEnd(start: number): number {
    let depth = 0;
    for (let index = start; index < this.tokens.length; index++) {
      const text = this.text(index);
      if (text === "(" || text === "[") depth++;
      else if (text === ")" || text === "]") depth--;
      else if (depth <= 0 && (text === ";" || text === "{" || text === "}")) {
        return index;
      }
    }
    return this.tokens.length;
  }

  /** The index of what closes the `(`, `[` or `{` at `open`, or the last token's */
  private closing(open: number): number {
    const opener = this.text(open);
    return this.closingOf(open, opener, CLOSER.get(opener) ?? opener);
  }

  private isNamed(index: number): boolean {
    const token = this.tokens[index];
    return token.name && this.isCandidate(token.text);
  }

  /** A name after `.` or `->`, which a member has */
  private isMember(index: number): boolean {
    const before = this.text(index - 1);
    return before === "." || before === "->";
  }

  /**
   * The name a head declares a function by: the name before its first
   * parenthesis that is no attribute's, unless a qualifier or a declarator
   * before it makes it none; -1 for none
   */
  private declaratorAt(start: number, end: number): number {
    let index = start;
    while (index < end) {
      if (this.text(index) !== "(") {
        index++;
      } else if (ATTRIBUTE_WORDS.has(this.text(index - 1))) {
        index = this.closing(index) + 1;
      } else {
        const name = index - 1;
        const named =
          name >= start &&
          this.tokens[name].name &&
          !QUALIFIED_BEFORE.has(this.text(name - 1));
        return named ? name : -1;
      }
    }
    return -1;
  }

  /**
   * A declaration with no body: every name it uses but a plain function's
   * own is unfollowed. In C++ `T name(x);` may declare an object `x`
   * initializes, so a function's is one whose parentheses no initializer
   * can be.
   */
  private declared(start: number, end: number): void {
    const plain = !this.anyIn(start, end, NOT_PLAIN);
    const named = plain ? this.declaratorAt(start, end) : -1;
    const declarator =
      named >= 0 && this.declaresParameters(named + 1) ? named : -1;
    for (let index = start; index < end; index++) {
      if (index === declarator) continue;
      if (this.isNamed(index) && !this.isMember(index)) {
        this.unitUnfollowed.add(this.text(index));
      }
    }
  }

  /**
   * True when the parentheses at `open` list a function's parameters and can
   * be no initializer: they are empty, or one item in them is no
   * expression, as two names in a row are, or words that only name a type
   */
  private declaresParameters(open: number): boolean {
    const close = this.closing(open);
    if (close === open + 1) return true;
    let item: string[] = [];
    let previousNamed = false;
    let proven = false;
    let index = open + 1;
    while (index <= close) {
      const text = this.text(index);
      if (index === close || text === ",") {
        proven ||= item.length > 0 && item.every((word) => TYPE_ONLY.has(word));
        item = [];
        previousNamed = false;
        index++;
        continue;
      }
      const closer = GROUP_CLOSER.get(text);
      if (closer !== undefined) {
        index = this.closingOf(index, text, closer) + 1;
        item.push(text);
        previousNamed = false;
        continue;
      }
      const named =
        this.tokens[index].name &&
        !BEFORE_AN_OPERAND.has(text) &&
        !OPERATOR_WORDS.has(text);
      proven ||= named && previousNamed;
      previousNamed = named && !OPERATOR_WORDS.has(text);
      item.push(text);
      index++;
    }
    return proven;
  }

  /** What closes the group `opener` opens at `open` with `closer`, or the last token */
  private closingOf(open: number, opener: string, closer: string): number {
    let depth = 0;
    for (let index = open; index < this.tokens.length; index++) {
      const text = this.text(index);
      if (text === opener) depth++;
      else if (text === closer && --depth === 0) return index;
    }
    return this.tokens.length - 1;
  }

  private anyIn(
    start: number,
    end: number,
    words: ReadonlySet<string>,
  ): boolean {
    for (let index = start; index < end; index++) {
      if (words.has(this.text(index))) return true;
    }
    return false;
  }

  /** The declarator of a function definition whose body is read, or null */
  private definedName(start: number, open: number): number | null {
    if (this.anyIn(start, open, NOT_READ)) return null;
    const name = this.declaratorAt(start, open);
    return name < 0 ? null : name;
  }

  /** What nothing reads: every name it uses but a member is unfollowed */
  private unread(start: number, end: number): void {
    for (let index = start; index < end; index++) {
      if (this.isNamed(index) && !this.isMember(index)) {
        this.unitUnfollowed.add(this.text(index));
      }
    }
  }

  /** A function defined at file scope, and the calls its body makes */
  private definition(
    start: number,
    nameIndex: number,
    open: number,
    close: number,
  ): void {
    const name = this.text(nameIndex);
    // The compilation defines a function by the name: no call of it is the program's
    if (this.isCandidate(name)) this.unitUnfollowed.add(name);
    const shadowed = new Set<string>();
    for (let index = start; index < open; index++) {
      if (index === nameIndex || !this.isNamed(index)) continue;
      // A parameter's name is the body's; a name in the return type is no call
      if (index > nameIndex) shadowed.add(this.text(index));
      else this.unitUnfollowed.add(this.text(index));
    }
    const calls = this.body(open, close, shadowed);
    if (calls.length > 0) {
      this.callers.push({ file: this.tokens[nameIndex].file, name, calls });
    }
  }

  /**
   * The calls a body makes, in order. A name the body also uses otherwise
   * is unfollowed and none of its calls is read, and a body a `goto` runs
   * through has none read at all.
   */
  private body(
    open: number,
    close: number,
    shadowed: Set<string>,
  ): IFrameworkCall[] {
    const calls: IFrameworkCall[] = [];
    let jumps = false;
    // Braces, and parentheses and brackets, the name is inside of
    let depth = 0;
    let grouped = 0;
    for (let index = open + 1; index < close; index++) {
      const text = this.text(index);
      if (text === "{") depth++;
      else if (text === "}") depth--;
      else if (text === "(" || text === "[") grouped++;
      else if (text === ")" || text === "]") grouped--;
      else if (text === "goto") jumps = true;
      if (!this.isNamed(index) || this.isMember(index)) continue;
      const call = this.callAt(index, depth + grouped);
      if (call === null) shadowed.add(text);
      else calls.push(call);
    }
    const unread = jumps ? calls.map((call) => call.callee) : [];
    for (const name of [...shadowed, ...unread]) this.unfollowed.add(name);
    return jumps ? [] : calls.filter((call) => !shadowed.has(call.callee));
  }

  /** The call the name at `index` makes, or null when it may be no call of a function at file scope */
  private callAt(index: number, depth: number): IFrameworkCall | null {
    const before = this.tokens[index - 1];
    const declaring = before.name
      ? !EXPRESSION_WORDS.has(before.text)
      : NOT_A_CALL_AFTER.has(before.text);
    if (declaring || this.text(index + 1) !== "(") return null;
    const close = this.closing(index + 1);
    return {
      callee: this.text(index),
      arguments: this.argumentCount(index + 1, close),
      unconditional:
        depth === 0 &&
        STATEMENT_START_AFTER.has(before.text) &&
        this.text(close + 1) === ";" &&
        !this.mentionsIn(index + 2, close),
    };
  }

  private mentionsIn(start: number, end: number): boolean {
    for (let index = start; index < end; index++) {
      if (this.isNamed(index)) return true;
    }
    return false;
  }

  /** How many arguments the parentheses from `open` to `close` pass */
  private argumentCount(open: number, close: number): number {
    if (close === open + 1) return 0;
    let count = 1;
    let depth = 0;
    for (let index = open + 1; index < close; index++) {
      const text = this.text(index);
      if (CLOSER.has(text)) depth++;
      else if (CLOSERS.has(text)) depth--;
      else if (text === "," && depth === 0) count++;
    }
    return count;
  }
}

export default FrameworkCallScan;
