import FrameworkFlows from "./FrameworkFlows";
import type ICompilationToken from "./types/ICompilationToken";
import type IFrameworkCall from "./types/IFrameworkCall";
import type IFrameworkSwitch from "./types/IFrameworkSwitch";
import type TFrameworkFlow from "./types/TFrameworkFlow";

const NOTHING = FrameworkFlows.NOTHING;

/**
 * How deep statements and operands may nest in a body that is read. Each
 * level is read by a call of its own, so a body nested deeper would run the
 * reader out of stack; such a body is not read.
 */
const DEPTH = 500;

/**
 * Words a body is not read through: a way in or out of them, or code they
 * run at another time, that no flow shows. A function that may return twice
 * resumes the body where it was called from anywhere after it.
 */
const NOT_READ_THROUGH = new Set([
  "try",
  "catch",
  "__try",
  "__except",
  "__finally",
  "__leave",
  "co_await",
  "co_yield",
  "co_return",
  "requires",
  "typeid",
  "_Generic",
  "__builtin_choose_expr",
  "__builtin_constant_p",
  "setjmp",
  "_setjmp",
  "__builtin_setjmp",
  "sigsetjmp",
  "__sigsetjmp",
  "savectx",
  "vfork",
  "getcontext",
  "swapcontext",
]);

/** Words of inline assembly, which may jump (`asm goto`) */
const ASSEMBLY_WORDS = new Set(["asm", "__asm__", "__asm"]);

/** Words whose operand is evaluated only for a variable length array's type */
const MAYBE_EVALUATED = new Set([
  "sizeof",
  "alignof",
  "_Alignof",
  "__alignof__",
  "__alignof",
  "typeof",
  "__typeof__",
  "__typeof",
  "typeof_unqual",
  "__typeof_unqual__",
]);

/** Words whose parenthesized operand is never evaluated */
const NOT_EVALUATED = new Set([
  "decltype",
  "noexcept",
  "offsetof",
  "__builtin_offsetof",
  "static_assert",
  "_Static_assert",
  "alignas",
  "_Alignas",
]);

/** Words whose parenthesized operand says how to compile, and may name a function to run (`cleanup`) */
const ATTRIBUTE_WORDS = new Set(["__attribute__", "__attribute", "__declspec"]);

/** Words that start a type's definition where a body may give one */
const TYPE_WORDS = new Set(["struct", "class", "union", "enum"]);

/** Between such a word and a type's body: its name, a template's, its bases */
const TYPE_HEAD = new Set(["::", ":", ",", "<", ">"]);

/** Words a declaration of a local initialized once has */
const ONCE_WORDS = new Set([
  "static",
  "thread_local",
  "_Thread_local",
  "__thread",
]);

/** Words after which a name is in an expression, not a declaration */
const EXPRESSION_WORDS = new Set([
  "return",
  "else",
  "do",
  "throw",
  "case",
  "sizeof",
  "new",
  "delete",
]);

/**
 * Before a name, what may make it a declaration or another function's name:
 * a type's `*`, `&`, `&&` or `>`, a qualifier, a destructor
 */
const NOT_A_CALL_AFTER = new Set(["::", "~", ">", "*", "&", "&&", "]"]);

/** What ends an operand of the operators that order nothing */
const STOPS = new Set([";", ")", "]", "}", ",", ":", "?", "&&"]);

/** Before a parenthesis, what makes it a call's arguments rather than a grouping */
const OPERAND_ENDS = new Set([")", "]", ">"]);

/** Operators of single-character tokens: the assignments, then the rest */
const ASSIGNMENTS = [
  "<<=",
  ">>=",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
];
const COMPARISONS = ["==", "!=", "<=", ">="];

/**
 * ADR-015: the ways through the body of a C or C++ function, as its calls of
 * the program's functions run on them. Each statement and operator of the
 * body is read for the order it runs its parts in; a construct the reader
 * does not model leaves the whole body unread, since a way through it could
 * run anything in any order.
 *
 * Operators that sequence nothing run their operands unordered, whatever
 * standard the file is compiled to, and so do `&&`, `||` and `,` in a file
 * that overloads one of them.
 */
class FrameworkBody {
  private at: number;
  private refused = false;
  /** How many statements and operands the cursor is inside */
  private depth = 0;

  /** For each switch being read, whether it has a `default` */
  private readonly defaults: boolean[] = [];

  private readonly statements: ReadonlyMap<string, () => TFrameworkFlow>;
  private readonly terms: ReadonlyMap<string, () => TFrameworkFlow>;

  private constructor(
    private readonly tokens: readonly ICompilationToken[],
    open: number,
    private readonly close: number,
    private readonly closing: (open: number) => number,
    private readonly isCandidateAt: (index: number) => boolean,
    private readonly shadowed: Set<string>,
    private readonly overloadsSequencing: boolean,
  ) {
    this.at = open + 1;
    this.statements = new Map([
      ["{", () => this.compound()],
      [";", () => this.empty()],
      ["if", () => this.ifStatement()],
      ["while", () => this.whileStatement()],
      ["do", () => this.doStatement()],
      ["for", () => this.forStatement()],
      ["switch", () => this.switchStatement()],
      ["case", () => this.caseLabel()],
      ["default", () => this.defaultLabel()],
      ["break", () => this.mark("break")],
      ["continue", () => this.mark("continue")],
      ["return", () => this.returnStatement()],
      ["goto", () => this.gotoStatement()],
    ]);
    const terms = new Map<string, () => TFrameworkFlow>();
    for (const word of MAYBE_EVALUATED) terms.set(word, () => this.maybeRun());
    for (const word of NOT_EVALUATED) terms.set(word, () => this.notRun());
    for (const word of ATTRIBUTE_WORDS) terms.set(word, () => this.attribute());
    for (const word of ASSEMBLY_WORDS) terms.set(word, () => this.assembly());
    for (const word of TYPE_WORDS) terms.set(word, () => this.typeBody());
    this.terms = terms;
  }

  /**
   * The ways through the body from `open` to `close`, its braces, or null
   * when it is not read. A name of the program's functions it uses other
   * than in a call it makes is added to `shadowed`.
   */
  static read(
    tokens: readonly ICompilationToken[],
    open: number,
    close: number,
    closing: (open: number) => number,
    isCandidateAt: (index: number) => boolean,
    shadowed: Set<string>,
    overloadsSequencing: boolean,
  ): TFrameworkFlow | null {
    const body = new FrameworkBody(
      tokens,
      open,
      close,
      closing,
      isCandidateAt,
      shadowed,
      overloadsSequencing,
    );
    if (!body.readable(open)) return null;
    const flow = body.block(close);
    return body.refused ? null : flow;
  }

  // ==========================================================================
  // Tokens
  // ==========================================================================

  private text(index: number): string {
    return this.tokens[index]?.text ?? "";
  }

  private is(text: string): boolean {
    return this.text(this.at) === text;
  }

  private expect(text: string): boolean {
    if (this.is(text)) {
      this.at++;
      return true;
    }
    this.refuse();
    return false;
  }

  private refuse(): void {
    this.refused = true;
    this.at = this.close;
  }

  private mentionsCandidate(start: number, end: number): boolean {
    for (let index = start; index < end; index++) {
      if (this.isCandidateAt(index)) return true;
    }
    return false;
  }

  /** False for a body with a construct no flow shows */
  private readable(open: number): boolean {
    for (let index = open + 1; index < this.close; index++) {
      const text = this.text(index);
      if (NOT_READ_THROUGH.has(text)) return false;
      // A computed `goto`, or one in assembly
      if (text === "goto" && this.text(index + 1) === "*") return false;
      if (ASSEMBLY_WORDS.has(text) && this.assemblyJumps(index + 1)) {
        return false;
      }
    }
    return true;
  }

  private assemblyJumps(index: number): boolean {
    let at = index;
    while (this.tokens[at]?.name) {
      if (this.text(at) === "goto") return true;
      at++;
    }
    return false;
  }

  /** How many tokens the assignment operator at `index` spells, or 0 */
  private assignmentWidth(index: number): number {
    const spelled = this.spelled(index, ASSIGNMENTS);
    if (spelled > 0) return spelled;
    if (this.spelled(index, COMPARISONS) > 0) return 0;
    return this.text(index) === "=" ? 1 : 0;
  }

  /** How many tokens the operator at `index` spells */
  private operatorWidth(index: number): number {
    return Math.max(
      1,
      this.spelled(index, ASSIGNMENTS),
      this.spelled(index, COMPARISONS),
      this.isOr(index) ? 2 : 0,
    );
  }

  /** The length of the one of `operators` the tokens from `index` spell, or 0 */
  private spelled(index: number, operators: readonly string[]): number {
    for (const operator of operators) {
      const fits = [...operator].every(
        (character, offset) => this.text(index + offset) === character,
      );
      if (fits) return operator.length;
    }
    return 0;
  }

  private isOr(index: number): boolean {
    return this.text(index) === "|" && this.text(index + 1) === "|";
  }

  private stops(): boolean {
    if (this.refused || this.at >= this.close) return true;
    return (
      STOPS.has(this.text(this.at)) ||
      this.isOr(this.at) ||
      this.assignmentWidth(this.at) > 0
    );
  }

  // ==========================================================================
  // Statements
  // ==========================================================================

  private block(close: number): TFrameworkFlow {
    const parts: TFrameworkFlow[] = [];
    while (this.at < close && !this.refused) parts.push(this.statement());
    return FrameworkFlows.sequence(parts);
  }

  private statement(): TFrameworkFlow {
    return this.nested(() => this.statementHere());
  }

  /** What `read` reads one level deeper, or nothing past `DEPTH`, where the body is not read */
  private nested(read: () => TFrameworkFlow): TFrameworkFlow {
    if (this.depth >= DEPTH) {
      this.refuse();
      return NOTHING;
    }
    this.depth++;
    const flow = read();
    this.depth--;
    return flow;
  }

  private statementHere(): TFrameworkFlow {
    const reader = this.statements.get(this.text(this.at));
    if (reader !== undefined) return reader();
    if (this.tokens[this.at].name && this.text(this.at + 1) === ":") {
      const label = this.text(this.at);
      this.at += 2;
      return { kind: "label", label };
    }
    return this.expressionStatement();
  }

  private compound(): TFrameworkFlow {
    const close = this.closing(this.at);
    this.at++;
    const flow = this.block(close);
    if (!this.refused) this.at = close + 1;
    return flow;
  }

  private empty(): TFrameworkFlow {
    this.at++;
    return NOTHING;
  }

  /** A statement that is an expression or a declaration; a local declared once runs its initializer once */
  private expressionStatement(): TFrameworkFlow {
    const start = this.at;
    const flow = this.expression();
    if (!this.expect(";")) return NOTHING;
    for (let index = start; index < this.at; index++) {
      if (ONCE_WORDS.has(this.text(index))) return FrameworkFlows.maybe(flow);
    }
    return flow;
  }

  private ifStatement(): TFrameworkFlow {
    this.at++;
    if (this.is("constexpr")) this.at++;
    // `if consteval` has no condition, and runs one branch at compile time
    if (!this.is("(")) {
      this.refuse();
      return NOTHING;
    }
    const condition = this.condition();
    const chosen = this.statement();
    let other: TFrameworkFlow = NOTHING;
    if (this.is("else")) {
      this.at++;
      other = this.statement();
    }
    return FrameworkFlows.sequence([
      condition,
      FrameworkFlows.choice([chosen, other]),
    ]);
  }

  /** A parenthesized condition, with C++'s statement before it */
  private condition(): TFrameworkFlow {
    if (!this.is("(")) {
      this.refuse();
      return NOTHING;
    }
    const close = this.closing(this.at);
    this.at++;
    const parts = [this.expression()];
    if (this.is(";")) {
      this.at++;
      parts.push(this.expression());
    }
    if (this.at !== close) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return FrameworkFlows.sequence(parts);
  }

  /** True for a parenthesized `1` or `true` at `open`, which never ends a loop */
  private alwaysTrue(open: number): boolean {
    const only = this.text(open + 1);
    return this.closing(open) === open + 2 && (only === "1" || only === "true");
  }

  private whileStatement(): TFrameworkFlow {
    this.at++;
    const endless = this.alwaysTrue(this.at);
    const test = this.condition();
    const body = this.statement();
    return {
      kind: "loop",
      test: endless ? null : test,
      testFirst: true,
      body,
      step: NOTHING,
    };
  }

  private doStatement(): TFrameworkFlow {
    this.at++;
    const body = this.statement();
    if (!this.expect("while")) return NOTHING;
    const endless = this.alwaysTrue(this.at);
    const test = this.condition();
    this.expect(";");
    return {
      kind: "loop",
      test: endless ? null : test,
      testFirst: false,
      body,
      step: NOTHING,
    };
  }

  private forStatement(): TFrameworkFlow {
    this.at++;
    if (!this.is("(")) {
      this.refuse();
      return NOTHING;
    }
    const open = this.at;
    const close = this.closing(open);
    const semicolons = this.topLevel(open, close, ";");
    if (semicolons.length === 2) return this.counted(close);
    const colon = this.topLevel(semicolons[0] ?? open, close, ":")[0];
    if (semicolons.length > 1 || colon === undefined) {
      this.refuse();
      return NOTHING;
    }
    return this.ranged(semicolons[0], colon, close);
  }

  /** `for (init; test; step)` from its parenthesis */
  private counted(close: number): TFrameworkFlow {
    this.at++;
    const init = this.is(";") ? NOTHING : this.expression();
    this.expect(";");
    const test = this.is(";") ? null : this.expression();
    this.expect(";");
    const step = this.at === close ? NOTHING : this.expression();
    const body = this.loopBody(close);
    return FrameworkFlows.sequence([
      init,
      { kind: "loop", test, testFirst: true, body, step },
    ]);
  }

  /** `for ([init;] declaration : range)`: the range is read once, and the body runs for each element */
  private ranged(
    semicolon: number | undefined,
    colon: number,
    close: number,
  ): TFrameworkFlow {
    this.at++;
    let init: TFrameworkFlow = NOTHING;
    if (semicolon !== undefined) {
      init = this.expression();
      this.expect(";");
    }
    if (this.mentionsCandidate(this.at, colon)) {
      this.refuse();
      return NOTHING;
    }
    this.at = colon + 1;
    const range = this.expression();
    const body = this.loopBody(close);
    return FrameworkFlows.sequence([
      init,
      range,
      { kind: "loop", test: NOTHING, testFirst: true, body, step: NOTHING },
    ]);
  }

  /** The statement a `for` header closing at `close` runs, once the header is read to it */
  private loopBody(close: number): TFrameworkFlow {
    if (this.at !== close) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return this.statement();
  }

  /** Each `text` from `start` to `close` outside any group */
  private topLevel(start: number, close: number, text: string): number[] {
    const found: number[] = [];
    let index = start + 1;
    while (index < close) {
      const at = this.text(index);
      if (at === "(" || at === "[" || at === "{") {
        index = this.closing(index) + 1;
        continue;
      }
      if (at === text) found.push(index);
      index++;
    }
    return found;
  }

  private switchStatement(): TFrameworkFlow {
    this.at++;
    const condition = this.condition();
    this.defaults.push(false);
    const body = this.statement();
    const matched: IFrameworkSwitch = {
      kind: "switch",
      body,
      matchesNoCase: this.defaults.pop() !== true,
    };
    return FrameworkFlows.sequence([condition, matched]);
  }

  /** `case value:`, whose value is a constant: nothing it names runs */
  private caseLabel(): TFrameworkFlow {
    if (this.defaults.length === 0) {
      this.refuse();
      return NOTHING;
    }
    this.at++;
    let questions = 0;
    while (this.at < this.close) {
      const text = this.text(this.at);
      if (text === "(" || text === "[" || text === "{") {
        this.at = this.closing(this.at);
      } else if (text === "?") {
        questions++;
      } else if (text === ":" && questions-- === 0) {
        break;
      }
      this.at++;
    }
    this.expect(":");
    return { kind: "case" };
  }

  private defaultLabel(): TFrameworkFlow {
    if (this.defaults.length === 0 || this.text(this.at + 1) !== ":") {
      this.refuse();
      return NOTHING;
    }
    this.defaults[this.defaults.length - 1] = true;
    this.at += 2;
    return { kind: "case" };
  }

  private mark(kind: "break" | "continue"): TFrameworkFlow {
    this.at++;
    this.expect(";");
    return { kind };
  }

  private returnStatement(): TFrameworkFlow {
    this.at++;
    const value = this.is(";") ? NOTHING : this.expression();
    this.expect(";");
    return FrameworkFlows.sequence([value, { kind: "end" }]);
  }

  private gotoStatement(): TFrameworkFlow {
    this.at++;
    if (!this.tokens[this.at]?.name) {
      this.refuse();
      return NOTHING;
    }
    const label = this.text(this.at);
    this.at++;
    this.expect(";");
    return { kind: "goto", label };
  }

  // ==========================================================================
  // Expressions
  // ==========================================================================

  /** Operands of `&&`, `||` or `,`, which a file that overloads one of them may run in any order */
  private sequenced(parts: readonly TFrameworkFlow[]): TFrameworkFlow {
    return this.overloadsSequencing
      ? FrameworkFlows.unordered(parts)
      : FrameworkFlows.sequence(parts);
  }

  /** Assignments with commas between: each runs after the one before */
  private expression(): TFrameworkFlow {
    const parts = [this.assignment()];
    while (this.is(",") && !this.refused) {
      this.at++;
      parts.push(this.assignment());
    }
    return this.sequenced(parts);
  }

  private assignment(): TFrameworkFlow {
    return this.nested(() => this.assignmentHere());
  }

  private assignmentHere(): TFrameworkFlow {
    if (this.is("throw")) {
      this.at++;
      const thrown = this.stops() ? NOTHING : this.assignment();
      return FrameworkFlows.sequence([thrown, { kind: "end" }]);
    }
    const left = this.conditional();
    const width = this.assignmentWidth(this.at);
    if (width === 0 || this.refused) return left;
    this.at += width;
    return FrameworkFlows.unordered([left, this.assignment()]);
  }

  private conditional(): TFrameworkFlow {
    const condition = this.logicalOr();
    if (!this.is("?") || this.refused) return condition;
    this.at++;
    // GNU `a ?: b` reads `a` once, and `b` only when `a` is zero
    if (this.is(":")) {
      this.at++;
      return FrameworkFlows.sequence([
        condition,
        FrameworkFlows.maybe(this.assignment()),
      ]);
    }
    const chosen = this.expression();
    if (!this.expect(":")) return NOTHING;
    const other = this.assignment();
    return FrameworkFlows.sequence([
      condition,
      FrameworkFlows.choice([chosen, other]),
    ]);
  }

  private logicalOr(): TFrameworkFlow {
    let flow = this.logicalAnd();
    while (this.isOr(this.at) && !this.refused) {
      this.at += 2;
      flow = this.shortCircuit(flow, this.logicalAnd());
    }
    return flow;
  }

  private logicalAnd(): TFrameworkFlow {
    let flow = this.unorderedOperands();
    while (this.is("&&") && !this.refused) {
      this.at++;
      flow = this.shortCircuit(flow, this.unorderedOperands());
    }
    return flow;
  }

  /** `right` runs after `left`, if at all; an overloaded operator runs both, in any order */
  private shortCircuit(
    left: TFrameworkFlow,
    right: TFrameworkFlow,
  ): TFrameworkFlow {
    return this.overloadsSequencing
      ? FrameworkFlows.unordered([left, right])
      : FrameworkFlows.sequence([left, FrameworkFlows.maybe(right)]);
  }

  /** Operands of operators that sequence nothing */
  private unorderedOperands(): TFrameworkFlow {
    const parts: TFrameworkFlow[] = [];
    while (!this.stops()) parts.push(this.term());
    return FrameworkFlows.unordered(parts);
  }

  /** One operand, or one operator's tokens, which run nothing */
  private term(): TFrameworkFlow {
    return this.nested(() => this.termHere());
  }

  private termHere(): TFrameworkFlow {
    const text = this.text(this.at);
    const reader = this.terms.get(text);
    if (reader !== undefined) return reader();
    if (text === "(") {
      const isCall =
        this.tokens[this.at - 1].name ||
        OPERAND_ENDS.has(this.text(this.at - 1));
      return this.postfix(isCall ? this.arguments() : this.parenthesized());
    }
    if (text === "{") return this.postfix(this.braced());
    if (text === "[") return this.bracketStart();
    if (text === "." || text === "->") return this.member();
    if (this.tokens[this.at].name) return this.postfix(this.named());
    this.at += this.operatorWidth(this.at);
    return NOTHING;
  }

  /** What follows an operand: a call of it, a subscript, a member */
  private postfix(operand: TFrameworkFlow): TFrameworkFlow {
    let flow = operand;
    while (!this.refused) {
      if (this.is("(")) {
        flow = FrameworkFlows.unordered([flow, this.arguments()]);
      } else if (this.is("[") && this.text(this.at + 1) !== "[") {
        flow = FrameworkFlows.unordered([flow, this.enclosed()]);
      } else if (this.is(".") || this.is("->")) {
        this.member();
      } else {
        return flow;
      }
    }
    return flow;
  }

  /** `.name` or `->name`: a member, whatever its name */
  private member(): TFrameworkFlow {
    this.at++;
    if (this.tokens[this.at]?.name) this.at++;
    return NOTHING;
  }

  /** A name: a call of one of the program's functions, another use of one, or anything else */
  private named(): TFrameworkFlow {
    const index = this.at;
    this.at++;
    if (!this.isCandidateAt(index)) {
      return this.is("(") ? this.arguments() : NOTHING;
    }
    const name = this.text(index);
    if (!this.is("(") || this.declaring(index)) {
      this.shadowed.add(name);
      return this.is("(") ? this.arguments() : NOTHING;
    }
    const open = this.at;
    const evaluated = this.arguments();
    const call: IFrameworkCall = {
      kind: "call",
      callee: name,
      arguments: this.argumentCount(open),
    };
    return FrameworkFlows.sequence([evaluated, call]);
  }

  /** True when the name at `index` may be declared, or be another function's name */
  private declaring(index: number): boolean {
    const before = this.tokens[index - 1];
    return before.name
      ? !EXPRESSION_WORDS.has(before.text)
      : NOT_A_CALL_AFTER.has(before.text);
  }

  /** How many arguments the parentheses at `open` pass */
  private argumentCount(open: number): number {
    const close = this.closing(open);
    if (close === open + 1) return 0;
    let count = 1;
    let depth = 0;
    for (let index = open + 1; index < close; index++) {
      const text = this.text(index);
      if (text === "(" || text === "[" || text === "{") depth++;
      else if (text === ")" || text === "]" || text === "}") depth--;
      else if (text === "," && depth === 0) count++;
    }
    return count;
  }

  /** The list in the bracket at the cursor, each item an assignment, read in any order */
  private list(): TFrameworkFlow {
    const close = this.closing(this.at);
    this.at++;
    const items: TFrameworkFlow[] = [];
    while (this.at < close && !this.refused) {
      items.push(this.assignment());
      if (this.is(",")) this.at++;
      else if (this.at !== close) this.refuse();
    }
    if (this.refused) return NOTHING;
    this.at = close + 1;
    return FrameworkFlows.unordered(items);
  }

  /** A call's arguments, which run in any order */
  private arguments(): TFrameworkFlow {
    return this.list();
  }

  /** A braced initializer, whose items C reads in any order */
  private braced(): TFrameworkFlow {
    return this.list();
  }

  /** A parenthesized expression; GNU's `({ ... })` runs statements no flow shows */
  private parenthesized(): TFrameworkFlow {
    if (this.text(this.at + 1) === "{") {
      this.refuse();
      return NOTHING;
    }
    return this.enclosed();
  }

  /** The expression between the bracket at the cursor and what closes it */
  private enclosed(): TFrameworkFlow {
    const close = this.closing(this.at);
    this.at++;
    const flow = this.expression();
    if (this.at !== close) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return flow;
  }

  /**
   * A `[` that starts an operand: an attribute `[[...]]`, a designator,
   * whose index is a constant, or a lambda, whose body runs where it is
   * called
   */
  private bracketStart(): TFrameworkFlow {
    const close = this.closing(this.at);
    const after = this.text(close + 1);
    const attribute = this.text(this.at + 1) === "[";
    const designator = after === "=" || after === "." || after === "[";
    if (!(attribute || designator) || this.mentionsCandidate(this.at, close)) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return NOTHING;
  }

  /** `sizeof x` and the like: the operand runs only for a variable length array's type */
  private maybeRun(): TFrameworkFlow {
    this.at++;
    if (this.is("(")) return FrameworkFlows.maybe(this.parenthesized());
    while (!this.stops() && !this.tokens[this.at].name && !this.isGroup()) {
      this.at++;
    }
    return this.stops() ? NOTHING : FrameworkFlows.maybe(this.term());
  }

  private isGroup(): boolean {
    return this.is("(") || this.is("[") || this.is("{");
  }

  /** `decltype(x)` and the like: the operand never runs, and names nothing that does */
  private notRun(): TFrameworkFlow {
    this.at++;
    if (this.is("(")) this.at = this.closing(this.at) + 1;
    return NOTHING;
  }

  /** `__attribute__((...))`: what it names runs at another time, as `cleanup` does */
  private attribute(): TFrameworkFlow {
    this.at++;
    return this.passOver();
  }

  /** Inline assembly, which calls nothing a flow can show */
  private assembly(): TFrameworkFlow {
    this.at++;
    while (this.tokens[this.at]?.name) this.at++;
    return this.passOver();
  }

  /** The parentheses at the cursor, which run nothing a flow shows: none may name one of the program's functions */
  private passOver(): TFrameworkFlow {
    if (!this.is("(")) return NOTHING;
    const close = this.closing(this.at);
    if (this.mentionsCandidate(this.at, close)) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return NOTHING;
  }

  /** `struct`, `class`, `union` or `enum`, and the body of the type it defines */
  private typeBody(): TFrameworkFlow {
    let index = this.at + 1;
    while (this.tokens[index]?.name || TYPE_HEAD.has(this.text(index))) {
      index++;
    }
    if (this.text(index) !== "{") {
      this.at++;
      return NOTHING;
    }
    const close = this.closing(index);
    if (this.mentionsCandidate(index, close)) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return NOTHING;
  }
}

export default FrameworkBody;
