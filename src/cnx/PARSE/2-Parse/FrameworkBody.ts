import CompilationDeclarators from "./CompilationDeclarators";
import CompilationNameUses from "./CompilationNameUses";
import type CompilationTokens from "./CompilationTokens";
import CompilationWords from "./CompilationWords";
import FrameworkFlows from "./FrameworkFlows";
import type ICompilationDeclarator from "./types/ICompilationDeclarator";
import type IFrameworkBodyReading from "./types/IFrameworkBodyReading";
import type IFrameworkCall from "./types/IFrameworkCall";
import type IFrameworkSwitch from "./types/IFrameworkSwitch";
import type TFrameworkFlow from "./types/TFrameworkFlow";

const NOTHING = FrameworkFlows.NOTHING;

/** What a body that is not read tells: nothing */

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

/**
 * Words whose operand, an expression or a type in parentheses, is evaluated
 * only for a variable length array's type
 */
const SIZE_OPERATORS = new Set([
  "sizeof",
  "alignof",
  "_Alignof",
  "__alignof__",
  "__alignof",
]);

/**
 * Words that give the type of their operand in parentheses, evaluated only
 * for a variable length array's type; a declarator may follow them
 */
const TYPE_OPERATORS = new Set([
  "typeof",
  "__typeof__",
  "__typeof",
  "typeof_unqual",
  "__typeof_unqual__",
]);

/**
 * After the term of a size operator's operand with no parentheses, what
 * goes on with the operand: a qualifier's `::`, braces
 */
const OPERAND_GOES_ON = new Set(["::", "{"]);

/** Words whose parenthesized operand is never evaluated */
const NOT_EVALUATED = new Set([
  "decltype",
  "noexcept",
  "offsetof",
  "__builtin_offsetof",
  ...CompilationWords.STATIC_ASSERTIONS,
  ...CompilationWords.ALIGNMENTS,
]);

/** Between such a word and a type's body: its name, a template's, its bases */
const TYPE_HEAD = new Set(["::", ":", ",", "<", ">"]);

/** The words after `enum` that make the enumeration scoped, before its name */
const SCOPED_ENUMERATION_KEYS = new Set(["class", "struct"]);

/** Words a declaration of a local initialized once has */
const ONCE_WORDS = new Set([
  "static",
  "thread_local",
  "_Thread_local",
  "__thread",
]);

/** What may follow the name a local's declarator declares */
const LOCAL_DECLARATOR_ENDS = new Set(["=", ";", ",", "[", "{"]);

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
 * that overloads one of them. The right operand of `&&` and `||` there
 * still only may run: the operator may be the built-in one, which skips it.
 */
class FrameworkBody {
  private at: number;
  private refused = false;
  /** How many statements and operands the cursor is inside */
  private depth = 0;

  /** For each switch being read, whether it has a `default` */
  private readonly defaults: boolean[] = [];

  /**
   * For each block being read, outermost first, the names of the program's
   * functions it declares: a use of one there means the declaration. The
   * function's own block holds its parameters.
   */
  private readonly scopes: Set<string>[];

  private readonly usedOtherwise: CompilationNameUses;
  private readonly ownNames = new Set<number>();
  private readonly callsOfOwnNames: IFrameworkCall[] = [];

  private readonly declarators: CompilationDeclarators;

  /** The first declarator of each declaration read so far, by where its name is */
  private readonly firstDeclarators = new Map<number, ICompilationDeclarator>();

  /** The commas between the declarators of each declaration read so far */
  private readonly declaratorCommas = new Set<number>();

  private readonly statements: ReadonlyMap<string, () => TFrameworkFlow>;
  private readonly terms: ReadonlyMap<string, () => TFrameworkFlow>;

  private constructor(
    private readonly tokens: CompilationTokens,
    open: number,
    private readonly close: number,
    private readonly isCandidateAt: (index: number) => boolean,
    parameters: ReadonlySet<string>,
    private readonly overloadsSequencing: boolean,
  ) {
    this.at = open + 1;
    this.scopes = [new Set(parameters)];
    this.usedOtherwise = new CompilationNameUses(tokens);
    this.declarators = new CompilationDeclarators(tokens);
    // A statement's condition and substatements declare names of its own
    this.statements = new Map([
      ["{", () => this.compound()],
      [";", () => this.empty()],
      ["if", () => this.inBlock(() => this.ifStatement())],
      ["while", () => this.inBlock(() => this.whileStatement())],
      ["do", () => this.doStatement()],
      ["for", () => this.inBlock(() => this.forStatement())],
      ["switch", () => this.inBlock(() => this.switchStatement())],
      ["case", () => this.caseLabel()],
      ["default", () => this.defaultLabel()],
      ["break", () => this.mark("break")],
      ["continue", () => this.mark("continue")],
      ["return", () => this.returnStatement()],
      ["goto", () => this.gotoStatement()],
    ]);
    const terms = new Map<string, () => TFrameworkFlow>();
    for (const word of SIZE_OPERATORS) {
      terms.set(word, () => this.sizeOperand());
    }
    for (const word of TYPE_OPERATORS) {
      terms.set(word, () => this.typeOperand());
    }
    for (const word of NOT_EVALUATED) terms.set(word, () => this.notRun());
    for (const word of CompilationWords.ATTRIBUTES) {
      terms.set(word, () => this.attribute());
    }
    for (const word of CompilationWords.ASSEMBLY) {
      terms.set(word, () => this.assembly());
    }
    for (const word of CompilationWords.TYPE_KEYS) {
      terms.set(word, () => this.typeBody());
    }
    this.terms = terms;
  }

  /**
   * What the body from `open` to `close`, its braces, does: the ways through
   * it, and the names of the program's functions it uses. `parameters` are
   * the names of the program's functions the function's parameters have.
   */
  static read(
    tokens: CompilationTokens,
    open: number,
    close: number,
    isCandidateAt: (index: number) => boolean,
    parameters: ReadonlySet<string>,
    overloadsSequencing: boolean,
  ): IFrameworkBodyReading {
    const body = new FrameworkBody(
      tokens,
      open,
      close,
      isCandidateAt,
      parameters,
      overloadsSequencing,
    );
    if (!body.readable(open)) return FrameworkBody.notRead(tokens);
    const flow = body.block(close);
    if (body.refused) return FrameworkBody.notRead(tokens);
    return {
      flow,
      usedOtherwise: body.usedOtherwise,
      ownNames: body.ownNames,
      callsOfOwnNames: body.callsOfOwnNames,
    };
  }

  /** What a body that is not read tells: nothing but that it is not */
  private static notRead(tokens: CompilationTokens): IFrameworkBodyReading {
    return {
      flow: null,
      usedOtherwise: new CompilationNameUses(tokens),
      ownNames: new Set(),
      callsOfOwnNames: [],
    };
  }

  // ==========================================================================
  // Tokens
  // ==========================================================================

  private is(word: string): boolean {
    return this.tokens.word(this.at) === word;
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
      const word = this.tokens.word(index);
      if (NOT_READ_THROUGH.has(word)) return false;
      // A `goto` in assembly; gotoStatement refuses a computed one
      if (
        CompilationWords.ASSEMBLY.has(word) &&
        this.assemblyJumps(index + 1)
      ) {
        return false;
      }
    }
    return true;
  }

  private assemblyJumps(index: number): boolean {
    let at = index;
    while (this.tokens.isName(at)) {
      if (this.tokens.text(at) === "goto") return true;
      at++;
    }
    return false;
  }

  /** How many tokens the assignment operator at `index` spells, or 0 */
  private assignmentWidth(index: number): number {
    const spelled = this.spelled(index, ASSIGNMENTS);
    if (spelled > 0) return spelled;
    if (this.spelled(index, COMPARISONS) > 0) return 0;
    return this.tokens.text(index) === "=" ? 1 : 0;
  }

  /**
   * How many tokens the operator at `index` spells: a comparison's `=` is
   * part of it, and no assignment's. No term starts at an assignment or at
   * `||`, since each ends the operands before it.
   */
  private operatorWidth(index: number): number {
    return Math.max(1, this.spelled(index, COMPARISONS));
  }

  /** The length of the one of `operators` the tokens from `index` spell, or 0 */
  private spelled(index: number, operators: readonly string[]): number {
    for (const operator of operators) {
      const fits = [...operator].every(
        (character, offset) => this.tokens.text(index + offset) === character,
      );
      if (fits) return operator.length;
    }
    return 0;
  }

  private stops(): boolean {
    if (this.refused || this.at >= this.close) return true;
    return (
      STOPS.has(this.tokens.text(this.at)) ||
      this.tokens.spellsOr(this.at) ||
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
    const reader = this.statements.get(this.tokens.text(this.at));
    if (reader !== undefined) return reader();
    if (this.tokens.isName(this.at) && this.tokens.text(this.at + 1) === ":") {
      const label = this.tokens.text(this.at);
      this.at += 2;
      return { kind: "label", label };
    }
    return this.expressionStatement();
  }

  private compound(): TFrameworkFlow {
    const close = this.tokens.closing(this.at);
    this.at++;
    const flow = this.inBlock(() => this.block(close));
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
    const flow = this.expressionOrDeclaration();
    if (!this.expect(";")) return NOTHING;
    for (let index = start; index < this.at; index++) {
      if (ONCE_WORDS.has(this.tokens.text(index)))
        return FrameworkFlows.maybe(flow);
    }
    return flow;
  }

  /**
   * An expression where a declaration may stand instead: a statement, or
   * the first part of a `for`'s, an `if`'s or a `switch`'s header. Where a
   * `;` ends a declaration there, its first declarator is the one the
   * declaration proves, whatever comes before its name, as in
   * `decltype(&idle) setup(&idle);`; and each declarator after the first is
   * read as the first is, past the comma before it, as in
   * `Lamp lamp, setup(level);`, which declares `setup` and calls nothing. A
   * condition, which no `;` ends, declares one declarator at most, so each
   * comma in it separates operands.
   */
  private expressionOrDeclaration(): TFrameworkFlow {
    const end = this.tokens.endOfPart(this.at, this.close);
    const declaration =
      this.tokens.text(end) === ";"
        ? this.declarators.declarationOf(this.at, end)
        : null;
    if (declaration !== null) {
      this.firstDeclarators.set(declaration.first.name, declaration.first);
      for (const comma of declaration.commas) this.declaratorCommas.add(comma);
    }
    return this.expression();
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
    const chosen = this.substatement();
    let other: TFrameworkFlow = NOTHING;
    if (this.is("else")) {
      this.at++;
      other = this.substatement();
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
    const close = this.tokens.closing(this.at);
    this.at++;
    const parts = [this.expressionOrDeclaration()];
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
    const only = this.tokens.text(open + 1);
    return (
      this.tokens.closing(open) === open + 2 &&
      (only === "1" || only === "true")
    );
  }

  private whileStatement(): TFrameworkFlow {
    this.at++;
    const endless = this.alwaysTrue(this.at);
    const test = this.condition();
    const body = this.substatement();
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
    const body = this.substatement();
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
    const close = this.tokens.closing(open);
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
    const init = this.is(";") ? NOTHING : this.expressionOrDeclaration();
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
      init = this.expressionOrDeclaration();
      this.expect(";");
    }
    // The name before the colon is the one the declaration declares, from
    // after the range, which is read once before the loop
    const declarator = colon - 1;
    if (this.mentionsCandidate(this.at, declarator)) {
      this.refuse();
      return NOTHING;
    }
    this.at = colon + 1;
    const range = this.expression();
    if (this.isCandidateAt(declarator)) this.declares(declarator);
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
    return this.substatement();
  }

  /** Each `text` from `start` to `close` outside any group */
  private topLevel(start: number, close: number, text: string): number[] {
    const found: number[] = [];
    let index = start + 1;
    while (index < close) {
      if (this.tokens.opensBracket(index)) {
        index = this.tokens.closing(index) + 1;
        continue;
      }
      if (this.tokens.text(index) === text) found.push(index);
      index++;
    }
    return found;
  }

  private switchStatement(): TFrameworkFlow {
    this.at++;
    const condition = this.condition();
    this.defaults.push(false);
    const body = this.substatement();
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
      const text = this.tokens.text(this.at);
      if (this.tokens.opensBracket(this.at)) {
        this.at = this.tokens.closing(this.at);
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
    if (this.defaults.length === 0 || this.tokens.text(this.at + 1) !== ":") {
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

  /** `goto label;`; a computed goto's `*` names no label, and is refused, as a jump no flow shows */
  private gotoStatement(): TFrameworkFlow {
    this.at++;
    if (!this.tokens.isName(this.at)) {
      this.refuse();
      return NOTHING;
    }
    const label = this.tokens.text(this.at);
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
    while (this.tokens.spellsOr(this.at) && !this.refused) {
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

  /**
   * `right` runs after `left`, if at all: a built-in `&&` or `||` may skip
   * it, and an overload, which runs both, may run them in any order
   */
  private shortCircuit(
    left: TFrameworkFlow,
    right: TFrameworkFlow,
  ): TFrameworkFlow {
    return this.sequenced([left, FrameworkFlows.maybe(right)]);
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
    const word = this.tokens.word(this.at);
    const reader = this.terms.get(word);
    if (reader !== undefined) return reader();
    if (word === "(") {
      const isCall =
        this.tokens.isName(this.at - 1) ||
        OPERAND_ENDS.has(this.tokens.text(this.at - 1));
      return this.postfix(isCall ? this.arguments() : this.parenthesized());
    }
    if (word === "{") return this.postfix(this.braced());
    if (word === "[") return this.bracketStart();
    if (word === "." || word === "->") return this.member();
    if (this.tokens.isName(this.at)) return this.postfix(this.named());
    this.at += this.operatorWidth(this.at);
    return NOTHING;
  }

  /** What follows an operand: a call of it, a subscript, a member */
  private postfix(operand: TFrameworkFlow): TFrameworkFlow {
    let flow = operand;
    while (!this.refused) {
      if (this.is("(")) {
        flow = FrameworkFlows.unordered([flow, this.arguments()]);
      } else if (this.is("[") && this.tokens.text(this.at + 1) !== "[") {
        flow = FrameworkFlows.unordered([flow, this.enclosed()]);
      } else if (this.is(".") || this.is("->")) {
        this.member();
      } else {
        return flow;
      }
    }
    return flow;
  }

  /** `.name`, `->name` or `.template name`: a member, whatever its name */
  private member(): TFrameworkFlow {
    this.at++;
    if (this.is("template")) this.at++;
    if (this.tokens.isName(this.at)) this.at = this.pastWholeName(this.at);
    return NOTHING;
  }

  /**
   * Where the token after the whole name at `index` is. In C++, a name
   * the word `operator` starts goes on with the operator's symbol, up to
   * the arguments of the call of the operator function it names, as in
   * `obj.operator<=(level)`, where `<=` compares nothing. Where no call
   * directly follows the whole name, as in `sort(&Board::operator<)` and
   * `&Flag::operator&& == other`, the name ends as `pastOperatorName` reads
   * it, and no `||`, `&&` or `?` after it is hidden.
   */
  private pastWholeName(index: number): number {
    if (this.tokens.text(index) !== "operator") return index + 1;
    const call = this.tokens.operatorParametersAt(index);
    return call >= 0 ? call : this.tokens.pastOperatorName(index);
  }

  /**
   * A name: a call of one of the program's functions, another use of one,
   * a use of one of the body's own names, or anything else
   */
  private named(): TFrameworkFlow {
    const index = this.at;
    this.at = this.pastWholeName(index);
    if (!this.isCandidateAt(index)) {
      return this.is("(") ? this.arguments() : NOTHING;
    }
    if (this.declaresLocal(index)) this.declares(index);
    if (this.isOwn(index)) {
      this.ownNames.add(index);
      if (!this.is("(")) return NOTHING;
      const { evaluated, call } = this.callOf(index);
      this.callsOfOwnNames.push(call);
      return evaluated;
    }
    if (!this.is("(") || this.mayBeDeclared(index)) {
      this.usedOtherwise.add(index);
      return this.is("(") ? this.arguments() : NOTHING;
    }
    const { evaluated, call } = this.callOf(index);
    return FrameworkFlows.sequence([evaluated, call]);
  }

  /** The arguments at the cursor, read, and the call the name at `index` makes with them */
  private callOf(index: number): {
    evaluated: TFrameworkFlow;
    call: IFrameworkCall;
  } {
    const open = this.at;
    const evaluated = this.arguments();
    const call: IFrameworkCall = {
      kind: "call",
      callee: this.tokens.text(index),
      arguments: this.argumentCount(open),
    };
    return { evaluated, call };
  }

  /**
   * True for a name a declaration in the body proves it declares as a
   * local. A declaration's first declarator is one, as `setup` is in
   * `decltype(&idle) setup = &idle;` and in `struct Hook {...} setup;`,
   * unless a parameter list follows its name: `Hook setup(level);` may
   * declare a function as well as initialize an object. Elsewhere, a name
   * before what may follow a local's declarator past its attributes is one:
   * after a type, as two names in a row prove, or after a pointer's or a
   * reference's mark that follows a type's keyword, the mark and the name in
   * parentheses or not, as in `char *name` and `void (*name)(void)`. A comma
   * between a declaration's declarators proves the declarator after it as a
   * type does. A function's declaration, as `void name [[deprecated]] ();`
   * is, declares no local.
   */
  private declaresLocal(index: number): boolean {
    const first = this.firstDeclarators.get(index);
    if (first !== undefined) return !this.declarators.namesFunction(first);
    const after = this.tokens.text(this.tokens.pastAttributes(index + 1));
    const mark = index - 1;
    if (after === ")" && this.tokens.text(mark - 1) === "(") {
      return this.marksPointer(mark) && this.mayPrecedeDeclaratorMark(mark - 2);
    }
    if (!LOCAL_DECLARATOR_ENDS.has(after)) return false;
    if (this.declaratorCommas.has(mark)) return true;
    if (this.tokens.isName(mark)) return !this.tokens.beginsOperand(mark);
    return this.marksPointer(mark) && this.mayPrecedeDeclaratorMark(mark - 1);
  }

  /**
   * True where a declarator's mark may follow `index`: past a type a
   * keyword names, as in `char *name`, or past a comma between a
   * declaration's declarators, as in `Lamp lamp, *name`
   */
  private mayPrecedeDeclaratorMark(index: number): boolean {
    return this.endsKeywordType(index) || this.declaratorCommas.has(index);
  }

  /**
   * True for the name at `index` that may be declared there: a
   * declaration's first declarator, one past a comma between a
   * declaration's declarators, or one where the tokens tell it may be
   */
  private mayBeDeclared(index: number): boolean {
    return (
      this.firstDeclarators.has(index) ||
      this.declaratorCommas.has(index - 1) ||
      this.tokens.mayBeDeclared(index)
    );
  }

  private marksPointer(index: number): boolean {
    return CompilationWords.POINTER_MARKS.has(this.tokens.text(index));
  }

  /** True for a type that ends at `index` and that a keyword names, as `char *const` does */
  private endsKeywordType(index: number): boolean {
    for (
      let at = index;
      CompilationWords.TYPE_ONLY.has(this.tokens.text(at));
      at--
    ) {
      if (this.tokens.isName(at)) return true;
    }
    return false;
  }

  /** The innermost block being read declares the name at `index` */
  private declares(index: number): void {
    this.scopes[this.scopes.length - 1].add(this.tokens.text(index));
    this.ownNames.add(index);
  }

  /** True for an unqualified name a block being read declares */
  private isOwn(index: number): boolean {
    if (this.tokens.isQualified(index)) return false;
    const name = this.tokens.text(index);
    return this.scopes.some((scope) => scope.has(name));
  }

  /** What `read` reads in a block of its own, whose declarations end with it */
  private inBlock(read: () => TFrameworkFlow): TFrameworkFlow {
    this.scopes.push(new Set());
    const flow = read();
    this.scopes.pop();
    return flow;
  }

  /** A statement's substatement, in a block of its own */
  private substatement(): TFrameworkFlow {
    return this.inBlock(() => this.statement());
  }

  /** How many arguments the parentheses at `open` pass */
  private argumentCount(open: number): number {
    const close = this.tokens.closing(open);
    if (close === open + 1) return 0;
    let count = 1;
    let index = open + 1;
    while (index < close) {
      if (this.tokens.opensBracket(index)) index = this.tokens.closing(index);
      else if (this.tokens.text(index) === ",") count++;
      index++;
    }
    return count;
  }

  /** The list in the bracket at the cursor, each item an assignment, read in any order */
  private list(): TFrameworkFlow {
    const close = this.tokens.closing(this.at);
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
    if (this.tokens.text(this.at + 1) === "{") {
      this.refuse();
      return NOTHING;
    }
    return this.enclosed();
  }

  /** The expression between the bracket at the cursor and what closes it */
  private enclosed(): TFrameworkFlow {
    const close = this.tokens.closing(this.at);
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
    const close = this.tokens.closing(this.at);
    const after = this.tokens.text(close + 1);
    const attribute = this.tokens.text(this.at + 1) === "[";
    const designator = after === "=" || after === "." || after === "[";
    if (!(attribute || designator) || this.mentionsCandidate(this.at, close)) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return NOTHING;
  }

  /**
   * `sizeof x`, `sizeof...(pack)` and the like: the operand runs only for a
   * variable length array's type. One in parentheses goes on as an operand
   * does, with a call, a subscript or a member, as `(fp)(x)` and
   * `(table)[i]` do; braces after it make a compound literal, which is not
   * read
   */
  private sizeOperand(): TFrameworkFlow {
    this.at = this.tokens.pastEllipsis(this.at + 1);
    if (!this.is("(")) return this.unparenthesizedOperand();
    const operand = this.postfix(this.parenthesized());
    if (this.is("{")) this.refuse();
    return FrameworkFlows.maybe(operand);
  }

  /**
   * A size operator's operand with no parentheses: its term, after the
   * operators before it. Where the operand goes on past its term, as
   * `new T(x)`, `f<int>(x)`, `Vendor::make(x)` and `T{x}` do, it is refused
   */
  private unparenthesizedOperand(): TFrameworkFlow {
    while (
      !this.stops() &&
      !this.tokens.isName(this.at) &&
      !this.tokens.opensBracket(this.at)
    ) {
      this.at++;
    }
    if (this.stops()) return NOTHING;
    const operand = this.term();
    if (this.operandGoesOn()) this.refuse();
    return FrameworkFlows.maybe(operand);
  }

  /**
   * Whether a size operator's operand goes on past the term just read: a
   * name or OPERAND_GOES_ON follows it, or a `<` that may open a template's
   * arguments, as in `sizeof f<int>(x)`, which this reader cannot tell from
   * a comparison. Any other `<` compares or shifts, as in `sizeof x < n`,
   * `sizeof x <= n` and `sizeof x << 2`
   */
  private operandGoesOn(): boolean {
    if (this.is("<")) {
      return this.tokens.mayOpenTemplateArguments(this.at, this.close);
    }
    return (
      this.tokens.isName(this.at) ||
      OPERAND_GOES_ON.has(this.tokens.text(this.at))
    );
  }

  /** `typeof (x)` and the like, a type: the operand runs only for a variable length array's type */
  private typeOperand(): TFrameworkFlow {
    this.at++;
    return FrameworkFlows.maybe(this.parenthesized());
  }

  /** `decltype(x)` and the like: the operand never runs, and names nothing that does */
  private notRun(): TFrameworkFlow {
    this.at++;
    if (this.is("(")) this.at = this.tokens.closing(this.at) + 1;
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
    while (this.tokens.isName(this.at)) this.at++;
    return this.passOver();
  }

  /** The parentheses at the cursor, which run nothing a flow shows: none may name one of the program's functions */
  private passOver(): TFrameworkFlow {
    if (!this.is("(")) return NOTHING;
    const close = this.tokens.closing(this.at);
    if (this.mentionsCandidate(this.at, close)) {
      this.refuse();
      return NOTHING;
    }
    this.at = close + 1;
    return NOTHING;
  }

  /** `struct`, `class`, `union` or `enum`, and the body of the type it defines */
  private typeBody(): TFrameworkFlow {
    const key = this.at;
    let index = key + 1;
    while (
      this.tokens.isName(index) ||
      TYPE_HEAD.has(this.tokens.text(index))
    ) {
      index++;
    }
    if (this.tokens.text(index) !== "{") {
      this.at++;
      return NOTHING;
    }
    const close = this.tokens.closing(index);
    if (this.mentionsCandidate(index, close)) {
      this.refuse();
      return NOTHING;
    }
    this.declaresTypeNamed(key);
    this.at = close + 1;
    return NOTHING;
  }

  /**
   * The block declares the name of the type the key at `key` defines with a
   * body, past the `class` or `struct` that makes an enumeration scoped, as
   * `struct setup { int unused; };` does in C++: past it, `setup();` makes a
   * temporary of the type and calls nothing. In C, a tag names nothing a
   * call reaches, and the scan keeps it apart, so it is no candidate.
   */
  private declaresTypeNamed(key: number): void {
    const name = SCOPED_ENUMERATION_KEYS.has(this.tokens.text(key + 1))
      ? key + 2
      : key + 1;
    if (this.isCandidateAt(name)) this.declares(name);
  }
}

export default FrameworkBody;
