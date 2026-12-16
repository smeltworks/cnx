import FrameworkBody from "./FrameworkBody";
import FrameworkFlows from "./FrameworkFlows";
import type ICompilationToken from "./types/ICompilationToken";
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
  // An assembler label renames the function the declaration names
  "__asm__",
  "__asm",
  "asm",
]);

/** In C++, the words a class's body follows */
const CLASS_WORDS = new Set(["struct", "union", "class"]);

/** What may end a data member's declarator in a class's body */
const DATA_MEMBER_ENDS = new Set([";", ",", "[", ":"]);

/**
 * In a class's body, what makes a name before a member declarator's end a
 * value rather than a member: an initializer, an argument, a template's
 * argument
 */
const NOT_DATA_MEMBER = new Set(["=", "(", "<"]);

/**
 * How far back a data member's declaration is looked for. One longer is
 * taken for no data member's, which keeps a class's body read in time in
 * proportion to it.
 */
const MEMBER_DECLARATION_TOKENS = 64;

/** After a declarator's parentheses, words only a function's declaration may have */
const FUNCTION_ONLY_AFTER = new Set(["noexcept", "throw"]);

/** In C, the words a tag follows: a tag names no function */
const TAG_WORDS = new Set(["struct", "union", "enum"]);

/** In C, the words whose braces hold members, which name no function */
const RECORD_WORDS = new Set(["struct", "union"]);

/** In C, what may follow a member's name in its declaration */
const MEMBER_ENDS = new Set([";", ",", ":", "[", ")"]);

/** What keeps a head with a body from being a function's definition that is read */
const NOT_READ = new Set(["template", "operator", "try", "="]);

/** Before a declarator, what makes it no name at file scope */
const QUALIFIED_BEFORE = new Set(["::", "~", ",", "(", ".", "->"]);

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

  /**
   * In C, names the compilation gives something of its own: a call of one
   * there is not the program's, and none can reach the program's function
   * by it, so it is no use of it
   */
  private readonly unitOwn = new Set<string>();

  private readonly unfollowed = new Set<string>();

  /** The program's function names the compilation defines a function by */
  private readonly defined = new Set<string>();

  /** Whether the compilation overloads `&&`, `||` or `,`, which then order nothing */
  private readonly overloadsSequencing: boolean;

  /** Where a name is a tag or a member, in C's name spaces apart from a function's */
  private readonly apart: ReadonlySet<number>;

  private constructor(
    private readonly tokens: readonly ICompilationToken[],
    private readonly isCandidate: (name: string) => boolean,
    private readonly inC: boolean,
  ) {
    this.apart = inC
      ? FrameworkCallScan.tagsAndMembers(tokens)
      : FrameworkCallScan.dataMembers(tokens);
    this.overloadsSequencing = tokens.some(
      (token, index) =>
        token.text === "operator" &&
        FrameworkCallScan.namesSequencing(tokens, index + 1),
    );
  }

  /**
   * What `tokens` call of each name `isCandidate` accepts. `inC` for a C
   * compilation, where `T name(...)` declares only a function, and a tag or
   * a member names nothing a call can reach.
   */
  static of(
    tokens: readonly ICompilationToken[],
    isCandidate: (name: string) => boolean,
    inC: boolean,
  ): IFrameworkCalls {
    const scan = new FrameworkCallScan(tokens, isCandidate, inC);
    // Text no compiler accepts says nothing about what it calls
    if (FrameworkCallScan.balanced(tokens)) scan.unit();
    else scan.unread(0, tokens.length);
    const callers = scan.callers
      .map((caller) => ({
        ...caller,
        body: FrameworkFlows.without(
          caller.body,
          new Set([...scan.unitUnfollowed, ...scan.unitOwn]),
        ),
      }))
      .filter((caller) => FrameworkFlows.calls(caller.body).length > 0);
    const unfollowed = new Set([...scan.unfollowed, ...scan.unitUnfollowed]);
    return {
      callers,
      unfollowed: [...unfollowed].sort((a, b) => a.localeCompare(b)),
      defined: [...scan.defined].sort((a, b) => a.localeCompare(b)),
    };
  }

  /**
   * Whether the operator named from `at` is `&&`, `||` or `,`. `||` is two
   * `|` tokens, and one `|` alone is bitwise or, which orders nothing
   */
  private static namesSequencing(
    tokens: readonly ICompilationToken[],
    at: number,
  ): boolean {
    const text = tokens[at]?.text;
    if (text === "&&" || text === ",") return true;
    return text === "|" && tokens[at + 1]?.text === "|";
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
    if (name !== null) this.definition(start, name, end, close);
    else if (this.inC && this.definesType(start, end)) {
      this.declaredInC(start, close + 1, -1);
    } else this.unread(start, close + 1);
    return close + 1;
  }

  /** True for a head whose brace opens a structure's, a union's or an enumeration's body */
  private definesType(start: number, open: number): boolean {
    let index = open - 1;
    if (this.tokens[index]?.name && !TAG_WORDS.has(this.text(index))) index--;
    return index >= start && TAG_WORDS.has(this.text(index));
  }

  /**
   * A C declaration from `start` to `end`, its function's declarator at
   * `declarator` aside. A name in an initializer or an array's bound is
   * used; one in a parameter list belongs to the list; any other the
   * declaration gives the compilation: an object, a type, an enumerator, a
   * function the compilation keeps or an assembler label renames.
   */
  private declaredInC(start: number, end: number, declarator: number): void {
    const at = { depth: 0, bounds: 0, initializer: -1 };
    let index = start;
    while (index < end) {
      if (at.initializer < 0 && this.listsParameters(index)) {
        index = this.closing(index) + 1;
        continue;
      }
      if (
        !FrameworkCallScan.punctuates(this.text(index), at) &&
        index !== declarator &&
        this.isNamed(index) &&
        !this.namesNoFunction(index)
      ) {
        const used = at.initializer >= 0 || at.bounds > 0;
        (used ? this.unitUnfollowed : this.unitOwn).add(this.text(index));
      }
      index++;
    }
  }

  /**
   * Moves `at` past a bracket, an initializer's `=`, or the `,` or `;` that
   * ends one; false for any other token. `depth` counts open brackets,
   * `bounds` open `[`, and `initializer` is the depth an initializer opened
   * at, or -1 outside one.
   */
  private static punctuates(
    text: string,
    at: { depth: number; bounds: number; initializer: number },
  ): boolean {
    if (CLOSER.has(text)) {
      at.depth++;
      if (text === "[") at.bounds++;
      return true;
    }
    if (CLOSERS.has(text)) {
      at.depth--;
      if (text === "]") at.bounds--;
      if (at.depth < at.initializer) at.initializer = -1;
      return true;
    }
    if (text === "=" && at.initializer < 0) {
      at.initializer = at.depth;
      return true;
    }
    if ((text === "," || text === ";") && at.depth === at.initializer) {
      at.initializer = -1;
      return true;
    }
    return false;
  }

  /** True for a `(` that lists parameters: after a name or a `)`, and not `(*` grouping a declarator */
  private listsParameters(index: number): boolean {
    if (this.text(index) !== "(" || this.text(index + 1) === "*") return false;
    const before = this.tokens[index - 1];
    return before !== undefined && (before.name || before.text === ")");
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

  /**
   * A name no function has: a member's after `.` or `->`, in C a tag or a
   * member declared, in C++ a data member declared; or no use of one, as in
   * `using ::name;`, which names the function at file scope itself
   */
  private namesNoFunction(index: number): boolean {
    const before = this.text(index - 1);
    if (before === "." || before === "->" || this.apart.has(index)) return true;
    return (
      before === "::" &&
      this.text(index - 2) === "using" &&
      this.text(index + 1) === ";"
    );
  }

  /**
   * In C++, each data member a class, structure or union declares directly
   * in its body. A call of the name in a member function's body may mean
   * the member, and such a body is not read; nowhere else can it.
   */
  private static dataMembers(
    tokens: readonly ICompilationToken[],
  ): Set<number> {
    const found = new Set<number>();
    // For each open brace, whether it holds a class's members
    const classes: boolean[] = [];
    for (let index = 0; index < tokens.length; index++) {
      const text = tokens[index].text;
      if (text === "{") {
        classes.push(FrameworkCallScan.opensClass(tokens, index));
      } else if (text === "}") classes.pop();
      else if (
        classes.at(-1) === true &&
        FrameworkCallScan.isDataMember(tokens, index)
      ) {
        found.add(index);
      }
    }
    return found;
  }

  /**
   * True for a name in a class's body that declares a data member: a
   * declarator after a type, before `;`, `,`, `[` or a bit-field's `:`, in a
   * declaration with no initializer, parentheses or template arguments,
   * that starts within `MEMBER_DECLARATION_TOKENS`
   */
  private static isDataMember(
    tokens: readonly ICompilationToken[],
    index: number,
  ): boolean {
    if (!tokens[index].name) return false;
    if (!DATA_MEMBER_ENDS.has(tokens[index + 1]?.text ?? "")) return false;
    const first = Math.max(0, index - MEMBER_DECLARATION_TOKENS);
    for (let at = index - 1; at >= first; at--) {
      const text = tokens[at].text;
      if (text === ";" || text === "{" || text === "}") return true;
      if (NOT_DATA_MEMBER.has(text)) return false;
    }
    return false;
  }

  /**
   * True for the brace at `open` after `struct`, `union` or `class` and the
   * class's name. An anonymous union's members are names of the scope it is
   * in, and so may be a function's.
   */
  private static opensClass(
    tokens: readonly ICompilationToken[],
    open: number,
  ): boolean {
    return (
      tokens[open - 1]?.name === true &&
      CLASS_WORDS.has(tokens[open - 2]?.text ?? "")
    );
  }

  /** In C, each tag, and each member a structure or union declares */
  private static tagsAndMembers(
    tokens: readonly ICompilationToken[],
  ): Set<number> {
    const found = new Set<number>();
    // For each open brace, whether it holds a structure's or union's members
    const records: boolean[] = [];
    for (let index = 0; index < tokens.length; index++) {
      const text = tokens[index].text;
      if (text === "{")
        records.push(FrameworkCallScan.opensRecord(tokens, index));
      else if (text === "}") records.pop();
      else if (FrameworkCallScan.isApart(tokens, index, records.at(-1))) {
        found.add(index);
      }
    }
    return found;
  }

  /** A tag, or a member's name where `inRecord` says braces hold members */
  private static isApart(
    tokens: readonly ICompilationToken[],
    index: number,
    inRecord: boolean | undefined,
  ): boolean {
    if (!tokens[index].name) return false;
    if (TAG_WORDS.has(tokens[index - 1]?.text ?? "")) return true;
    return inRecord === true && MEMBER_ENDS.has(tokens[index + 1]?.text ?? "");
  }

  /** True for the brace at `open` after `struct` or `union`, and the tag if there is one */
  private static opensRecord(
    tokens: readonly ICompilationToken[],
    open: number,
  ): boolean {
    let index = open - 1;
    if (tokens[index]?.name && !RECORD_WORDS.has(tokens[index].text)) index--;
    return RECORD_WORDS.has(tokens[index]?.text ?? "");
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
    // C has no initializer in parentheses: a declarator before them is a function's
    const declarator =
      named >= 0 && (this.inC || this.listsOnlyParameters(named + 1))
        ? named
        : -1;
    if (this.inC) {
      this.declaredInC(start, end, declarator);
      return;
    }
    for (let index = start; index < end; index++) {
      if (index === declarator) continue;
      if (this.isNamed(index) && !this.namesNoFunction(index)) {
        this.unitUnfollowed.add(this.text(index));
      }
    }
  }

  /**
   * True when the parentheses at `open` can be no initializer: they list
   * parameters, or `noexcept` or `throw` follows them, which follows no
   * object's initializer
   */
  private listsOnlyParameters(open: number): boolean {
    const after = this.text(this.closing(open) + 1);
    return FUNCTION_ONLY_AFTER.has(after) || this.declaresParameters(open);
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
    for (const name of this.namesIn(start, end)) this.unitUnfollowed.add(name);
  }

  /** Each name of the program's functions from `start` to `end` that is no member */
  private namesIn(start: number, end: number): string[] {
    const names: string[] = [];
    for (let index = start; index < end; index++) {
      if (this.isNamed(index) && !this.namesNoFunction(index)) {
        names.push(this.text(index));
      }
    }
    return names;
  }

  /** A function defined at file scope, and the calls its body makes */
  private definition(
    start: number,
    nameIndex: number,
    open: number,
    close: number,
  ): void {
    const name = this.text(nameIndex);
    // The compilation defines a function by the name: no call of it is the
    // program's. In C that is its own function, or a second definition the
    // build cannot link; in C++ it may be an overload, which a call reaches
    if (this.isCandidate(name)) {
      (this.inC ? this.unitOwn : this.unitUnfollowed).add(name);
      this.defined.add(name);
    }
    const shadowed = new Set<string>();
    for (let index = start; index < open; index++) {
      if (index === nameIndex || !this.isNamed(index)) continue;
      if (this.namesNoFunction(index)) continue;
      // A parameter's name is the body's; a name in the return type is no
      // call, and in C only a type
      if (index > nameIndex) shadowed.add(this.text(index));
      else if (!this.inC) this.unitUnfollowed.add(this.text(index));
    }
    const body = FrameworkBody.read(
      this.tokens,
      open,
      close,
      (at) => this.closing(at),
      (at) => this.isNamed(at) && !this.namesNoFunction(at),
      shadowed,
      this.overloadsSequencing,
    );
    // A body that is not read may call any name it uses, anywhere in it
    const unread = body === null ? this.namesIn(open + 1, close) : [];
    for (const used of [...shadowed, ...unread]) this.unfollowed.add(used);
    if (body === null) return;
    const calls = FrameworkFlows.without(body, shadowed);
    if (FrameworkFlows.calls(calls).length > 0) {
      this.callers.push({
        file: this.tokens[nameIndex].file,
        name,
        body: calls,
      });
    }
  }
}

export default FrameworkCallScan;
