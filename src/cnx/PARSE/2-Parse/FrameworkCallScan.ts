import CompilationDeclarators from "./CompilationDeclarators";
import CompilationNameUses from "./CompilationNameUses";
import type CompilationTokens from "./CompilationTokens";
import CompilationWords from "./CompilationWords";
import FrameworkBody from "./FrameworkBody";
import FrameworkClasses from "./FrameworkClasses";
import FrameworkFlows from "./FrameworkFlows";
import type IFrameworkCaller from "./types/IFrameworkCaller";
import type IFrameworkCall from "./types/IFrameworkCall";
import type ICompilationDeclarator from "./types/ICompilationDeclarator";
import type IFrameworkCalls from "./types/IFrameworkCalls";
import type IFrameworkUncreditedCall from "./types/IFrameworkUncreditedCall";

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
  ...CompilationWords.ASSEMBLY,
]);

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

/** Where a C declaration's reader is: how deep in brackets, how deep in `[`, and the depth an initializer opened at, or -1 */
interface IDeclarationDepth {
  depth: number;
  bounds: number;
  initializer: number;
}

/**
 * ADR-015: what a C or C++ compilation calls of the names the program's
 * functions may have, read from its tokens as its build preprocessed them.
 *
 * A call is read where the compilation can mean only a function at file scope
 * by the name: an unqualified call in the body of a function defined at file
 * scope, or in a linkage block there, of a name the compilation declares
 * nowhere else than as such a function. A name a scope declares something
 * else by that no call outside the scope reaches -- a class's member, a
 * function's parameter, a local -- is the scope's own: a call of it there is
 * none of the program's, and no other use. Every other use of the name -- a
 * value, a declaration of something else, a use inside a namespace, a class
 * or an initializer, a call from a body a `goto` runs through -- is
 * unfollowed, and so is any use in the compilation of a name it defines or
 * declares at file scope as anything but a plain function.
 */
class FrameworkCallScan {
  private readonly callers: IFrameworkCaller[] = [];

  /** Names the compilation may mean another function by: none of its calls of one is read */
  private readonly unitUnfollowed: CompilationNameUses;

  /**
   * In C, names the compilation gives something of its own: a call of one
   * there is not the program's, and none can reach the program's function
   * by it, so it is no use of it
   */
  private readonly unitOwn: CompilationNameUses;

  /** Names a function's head or body uses other than in a call it reads: none of its calls of one is read */
  private readonly unfollowed: CompilationNameUses;

  /** The program's function names the compilation defines a function by */
  private readonly defined = new Set<string>();

  /**
   * In C++, the parameter types of each name's first declaration as a plain
   * function at file scope, as its list spells them: a later declaration
   * that spells them otherwise may declare an overload
   */
  private readonly typesFirstDeclared = new Map<string, string>();

  private readonly declarators: CompilationDeclarators;

  /** Whether the compilation overloads `&&`, `||` or `,`, which then order nothing */
  private readonly overloadsSequencing: boolean;

  /**
   * Where a name names nothing a call outside its own scope reaches: in C a
   * tag or a member, in C++ what a class's scope keeps apart
   */
  private readonly apart: ReadonlySet<number>;

  /**
   * In C++, the names the compilation proves name no array where a use at
   * file scope spells one alone: a parameter's `const` before one qualifies
   * the parameter, and C++ leaves it out of its function's type
   */
  private readonly namesProvenNoArray: ReadonlySet<string>;

  /** In C++, the names the compilation proves name no array where a qualifier qualifies one */
  private readonly qualifiedNamesProvenNoArray: ReadonlySet<string>;

  private constructor(
    private readonly tokens: CompilationTokens,
    private readonly isCandidate: (name: string) => boolean,
  ) {
    this.unitUnfollowed = new CompilationNameUses(tokens);
    this.unitOwn = new CompilationNameUses(tokens);
    this.unfollowed = new CompilationNameUses(tokens);
    this.declarators = new CompilationDeclarators(tokens);
    this.overloadsSequencing = FrameworkCallScan.overloadsSequencing(tokens);
    if (tokens.inC) {
      this.apart = FrameworkCallScan.tagsAndMembers(tokens);
      // C declares no overloads, whose parameters' types would be compared
      this.namesProvenNoArray = new Set();
      this.qualifiedNamesProvenNoArray = new Set();
    } else {
      const classes = FrameworkClasses.read(tokens, (index) =>
        this.namesCandidate(index),
      );
      this.apart = classes.apart;
      this.namesProvenNoArray = classes.namesProvenNoArray;
      this.qualifiedNamesProvenNoArray = classes.qualifiedNamesProvenNoArray;
    }
  }

  /**
   * What `tokens` call of each name `isCandidate` accepts. In a C
   * compilation's tokens, `T name(...)` declares only a function, and a tag
   * or a member names nothing a call can reach.
   */
  static of(
    tokens: CompilationTokens,
    isCandidate: (name: string) => boolean,
  ): IFrameworkCalls {
    const scan = new FrameworkCallScan(tokens, isCandidate);
    // Text no compiler accepts says nothing about what it calls
    if (tokens.isBalanced()) scan.unit();
    else scan.unread(0, tokens.length);
    const callers = scan.callers
      .map((caller) => {
        const split = FrameworkFlows.split(caller.body, (call) =>
          scan.uncreditedInUnit(call),
        );
        return {
          ...caller,
          body: split.credited,
          uncredited: [...caller.uncredited, ...split.uncredited],
        };
      })
      // A caller none of whose calls is credited calls nothing a walk follows
      .filter((caller) => FrameworkFlows.calls(caller.body).length > 0);
    const unfollowed = new CompilationNameUses(tokens);
    unfollowed.addAll(scan.unfollowed);
    unfollowed.addAll(scan.unitUnfollowed);
    return {
      callers,
      unfollowed: unfollowed.uses(),
      defined: [...scan.defined].sort((a, b) => a.localeCompare(b)),
    };
  }

  /** Why `call` calls none of the program's functions, from what the whole compilation declares and uses */
  private uncreditedInUnit(
    call: IFrameworkCall,
  ): IFrameworkUncreditedCall | null {
    return (
      this.unitUnfollowed.uncredited(call, "unfollowed") ??
      this.unitOwn.uncredited(call, "own")
    );
  }

  /** True when `tokens` overload `&&`, `||` or `,`, which then order nothing */
  private static overloadsSequencing(tokens: CompilationTokens): boolean {
    for (let index = 0; index < tokens.length; index++) {
      if (tokens.word(index) !== "operator") continue;
      const named = index + 1;
      const text = tokens.text(named);
      if (text === "&&" || text === "," || tokens.spellsOr(named)) return true;
    }
    return false;
  }

  /** True for a name at `index` the program's functions may have: no member's after `.` or `->` */
  private namesCandidate(index: number): boolean {
    return (
      this.tokens.isName(index) &&
      this.isCandidate(this.tokens.text(index)) &&
      !this.tokens.namesMember(index)
    );
  }

  /**
   * True for a name at `index` that may mean one of the program's
   * functions: a candidate's that nothing keeps apart, and no
   * `using ::name;`, which names the function at file scope itself
   */
  private isCandidateAt(index: number): boolean {
    return (
      this.namesCandidate(index) &&
      !this.apart.has(index) &&
      !this.namesItselfInUsing(index)
    );
  }

  /**
   * True for the name in `using ::name;`, which is no use of the function it
   * names: the one at file scope, whose name `::` alone qualifies
   */
  private namesItselfInUsing(index: number): boolean {
    return (
      this.tokens.declaresInUsing(index) &&
      this.tokens.text(index - 2) === "using"
    );
  }

  /** Each declaration at file scope, a linkage block's included */
  private unit(): void {
    let index = 0;
    while (index < this.tokens.length) {
      const text = this.tokens.text(index);
      // A stray `;`, or the end of a linkage block
      if (text === ";" || text === "}") index++;
      else index = this.declaration(index);
    }
  }

  /** One declaration from `start`; where the next one starts */
  private declaration(start: number): number {
    if (
      this.tokens.namesLinkage(start + 1) &&
      this.tokens.text(start + 2) === "{"
    ) {
      return start + 3; // A linkage block's declarations are at file scope
    }
    const end = this.headEnd(start);
    const stop = this.tokens.text(end);
    if (stop !== "{") {
      this.declared(start, end);
      return stop === ";" ? end + 1 : end;
    }
    const close = this.tokens.closing(end);
    const declarator = this.definedDeclarator(start, end);
    if (declarator !== null) this.definition(start, declarator, end, close);
    else if (this.tokens.inC && this.definesType(start, end)) {
      this.declaredInC(start, close + 1, -1, -1);
    } else this.unread(start, close + 1);
    return close + 1;
  }

  /** True for a head whose brace opens a structure's, a union's or an enumeration's body */
  private definesType(start: number, open: number): boolean {
    return (
      FrameworkCallScan.tagWordBefore(this.tokens, open, TAG_WORDS) >= start
    );
  }

  /**
   * A C declaration from `start` to `end`, its function's declarator at
   * `declarator` aside, with the name of its first declarator at `first`.
   * A name in an initializer or an array's bound is used; one in a
   * parameter list belongs to the list; any other the declaration gives
   * the compilation: an object, a type, an enumerator, a function the
   * compilation keeps or an assembler label renames.
   */
  private declaredInC(
    start: number,
    end: number,
    declarator: number,
    first: number,
  ): void {
    const at: IDeclarationDepth = { depth: 0, bounds: 0, initializer: -1 };
    let index = start;
    while (index < end) {
      if (at.initializer < 0 && this.listsParameters(index, first)) {
        index = this.tokens.closing(index) + 1;
        continue;
      }
      if (
        !this.punctuates(index, at) &&
        index !== declarator &&
        this.isCandidateAt(index)
      ) {
        const used = at.initializer >= 0 || at.bounds > 0;
        (used ? this.unitUnfollowed : this.unitOwn).add(index);
      }
      index++;
    }
  }

  /**
   * Moves `at` past a bracket at `index`, an initializer's `=`, or the `,`
   * or `;` that ends one; false for any other token. `depth` counts open
   * brackets, `bounds` open `[`, and `initializer` is the depth an
   * initializer opened at, or -1 outside one.
   */
  private punctuates(index: number, at: IDeclarationDepth): boolean {
    const text = this.tokens.text(index);
    if (this.tokens.opensBracket(index)) {
      at.depth++;
      if (text === "[") at.bounds++;
      return true;
    }
    if (this.tokens.closesBracket(index)) {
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

  /**
   * True for a `(` that lists parameters: after a name or a `)`, and not
   * one that groups a declarator, as `(*` does, and as those around
   * `first`, a declaration's first declarator's name, do in C, which has
   * no initializer in parentheses: `(setup)` in `static handler_t (setup);`
   */
  private listsParameters(index: number, first: number): boolean {
    if (this.tokens.text(index) !== "(") return false;
    const groups =
      this.tokens.text(index + 1) === "*" ||
      (index < first && first < this.tokens.closing(index));
    if (groups) return false;
    const before = index - 1;
    return this.tokens.isName(before) || this.tokens.text(before) === ")";
  }

  /** Where a head ends: its `;` or `{` outside parentheses and brackets, or a `}` */
  private headEnd(start: number): number {
    let index = start;
    while (index < this.tokens.length) {
      const text = this.tokens.text(index);
      if (text === ";" || text === "{" || text === "}") return index;
      index =
        text === "(" || text === "["
          ? this.tokens.closing(index) + 1
          : index + 1;
    }
    return this.tokens.length;
  }

  /** In C, each tag, and each member a structure or union declares */
  private static tagsAndMembers(tokens: CompilationTokens): Set<number> {
    const found = new Set<number>();
    // For each open brace, whether it holds a structure's or union's members
    const records: boolean[] = [];
    for (let index = 0; index < tokens.length; index++) {
      const text = tokens.text(index);
      if (text === "{") {
        records.push(
          FrameworkCallScan.tagWordBefore(tokens, index, RECORD_WORDS) >= 0,
        );
      } else if (text === "}") records.pop();
      else if (FrameworkCallScan.isApart(tokens, index, records.at(-1))) {
        found.add(index);
      }
    }
    return found;
  }

  /** A tag, or a member's name where `inRecord` says braces hold members */
  private static isApart(
    tokens: CompilationTokens,
    index: number,
    inRecord: boolean | undefined,
  ): boolean {
    if (!tokens.isName(index)) return false;
    if (TAG_WORDS.has(tokens.text(index - 1))) return true;
    return inRecord === true && MEMBER_ENDS.has(tokens.text(index + 1));
  }

  /** Where the one of `words` before the brace at `open` is, a tag between them aside; -1 for none */
  private static tagWordBefore(
    tokens: CompilationTokens,
    open: number,
    words: ReadonlySet<string>,
  ): number {
    let index = open - 1;
    if (tokens.isName(index) && !words.has(tokens.text(index))) index--;
    return words.has(tokens.text(index)) ? index : -1;
  }

  /**
   * A declaration with no body: every name it uses but a plain function's
   * own and its parameters' is unfollowed, and so is a plain function's
   * own where it may declare an overload
   */
  private declared(start: number, end: number): void {
    const plain = !this.anyIn(start, end, NOT_PLAIN);
    const named = plain ? this.declaredDeclarator(start, end) : null;
    if (this.tokens.inC) {
      // C has no initializer in parentheses: a declarator before them is a function's
      const first = this.declarators.firstDeclaratorOf(start, end, null);
      this.declaredInC(start, end, named?.name ?? -1, first?.name ?? -1);
      return;
    }
    const declarator =
      named !== null && this.declaresFunction(named) ? named : null;
    if (declarator !== null && this.declaresOverload(declarator)) {
      this.unitUnfollowed.add(declarator.name);
    }
    const parameters = new Set(
      declarator === null
        ? []
        : this.declarators.parametersOf(declarator.parameters),
    );
    for (let index = start; index < end; index++) {
      if (index === declarator?.name || parameters.has(index)) continue;
      if (this.isCandidateAt(index)) this.unitUnfollowed.add(index);
    }
  }

  /**
   * True when the plain function's `declarator` may declare an overload of
   * a function by its name, which a call of the name may reach in place of
   * the program's: its parameters are a variadic function's or a
   * template's, which no function cnx writes has, or an earlier declaration
   * of the name spells its parameters' types otherwise
   */
  private declaresOverload({
    name,
    parameters,
  }: ICompilationDeclarator): boolean {
    if (!this.isCandidateAt(name)) return false;
    if (this.declarators.listsVariadicOrTemplateParameters(parameters)) {
      return true;
    }
    const functionName = this.tokens.text(name);
    const types = this.declarators.parameterTypesOf(
      parameters,
      (typeName, qualified) =>
        (qualified
          ? this.qualifiedNamesProvenNoArray
          : this.namesProvenNoArray
        ).has(typeName),
    );
    const firstTypes = this.typesFirstDeclared.get(functionName);
    if (firstTypes === undefined) {
      this.typesFirstDeclared.set(functionName, types);
    }
    return firstTypes !== undefined && firstTypes !== types;
  }

  /**
   * True when the C++ `declarator`, before parentheses, declares a
   * function. `T name(x);` may declare an object `x` initializes, so a
   * function's is one whose type is `void`, which no object has, before its
   * name and the parentheses and attributes around it, or whose
   * parentheses no initializer can be.
   */
  private declaresFunction({
    name,
    parameters,
  }: ICompilationDeclarator): boolean {
    const before = this.declarators.beforeDeclarator(name);
    return (
      this.tokens.text(before) === "void" ||
      this.listsOnlyParameters(parameters)
    );
  }

  /**
   * True when the parentheses at `open` can be no initializer: they list
   * parameters, or `noexcept` or `throw` follows them, which follows no
   * object's initializer
   */
  private listsOnlyParameters(open: number): boolean {
    const after = this.tokens.text(this.tokens.closing(open) + 1);
    return FUNCTION_ONLY_AFTER.has(after) || this.declaresParameters(open);
  }

  /**
   * True when the parentheses at `open` list a function's parameters and can
   * be no initializer: they are empty, or one item in them is no
   * expression, as two names in a row are, or words that only name a type
   */
  private declaresParameters(open: number): boolean {
    const close = this.tokens.closing(open);
    if (close === open + 1) return true;
    let item: string[] = [];
    let previousNamed = false;
    let proven = false;
    let index = open + 1;
    while (index <= close) {
      const text = this.tokens.text(index);
      if (index === close || text === ",") {
        proven ||=
          item.length > 0 &&
          item.every((word) => CompilationWords.TYPE_ONLY.has(word));
        item = [];
        previousNamed = false;
        index++;
        continue;
      }
      if (this.tokens.opensBracket(index) || text === "<") {
        index = this.tokens.closing(index) + 1;
        item.push(text);
        previousNamed = false;
        continue;
      }
      const named =
        this.tokens.isName(index) && !this.tokens.beginsOperand(index);
      proven ||= named && previousNamed;
      previousNamed = named;
      item.push(text);
      index++;
    }
    return proven;
  }

  private anyIn(
    start: number,
    end: number,
    words: ReadonlySet<string>,
  ): boolean {
    for (let index = start; index < end; index++) {
      if (words.has(this.tokens.word(index))) return true;
    }
    return false;
  }

  /**
   * The declarator of a function definition whose body is read, or null:
   * read as each definition's is, past the linkage its head may name, and
   * of a function at file scope, which a call reaches by its name. A
   * member's, which `::` qualifies or a destructor's `~` names, is none,
   * however parentheses group it, as in `void (Board::run)() {`
   */
  private definedDeclarator(
    start: number,
    open: number,
  ): ICompilationDeclarator | null {
    if (this.anyIn(start, open, NOT_READ)) return null;
    const head = this.pastLinkage(start);
    return this.atFileScope(
      this.declarators.functionDefinedBy(head, open, null),
    );
  }

  /**
   * The declarator a declaration with no body, from `start` to `end`, may
   * declare a function at file scope by, or null: read as a definition's
   * head is, past the linkage it may name, so parentheses group the name in
   * `void (setup)(void);` as they do in a definition's
   */
  private declaredDeclarator(
    start: number,
    end: number,
  ): ICompilationDeclarator | null {
    const head = this.pastLinkage(start);
    return this.atFileScope(
      this.declarators.functionDeclaredBy(head, end, null),
    );
  }

  /** Where the declaration from `start` goes on past the linkage it may name, as `extern "C"` */
  private pastLinkage(start: number): number {
    return this.tokens.namesLinkage(start + 1) ? start + 2 : start;
  }

  /**
   * `declarator` where it names a function at file scope, which a call
   * reaches by its name; null for none, and for a member's, which `::`
   * qualifies or a destructor's `~` names
   */
  private atFileScope(
    declarator: ICompilationDeclarator | null,
  ): ICompilationDeclarator | null {
    if (declarator === null) return null;
    const name = declarator.name;
    const named =
      !this.tokens.isQualified(name) && this.tokens.text(name - 1) !== "~";
    return named ? declarator : null;
  }

  /** What nothing reads: every name it uses that may mean one of the program's functions is unfollowed */
  private unread(start: number, end: number): void {
    this.unitUnfollowed.addAll(this.candidatesIn(start, end));
  }

  /** Each use from `start` to `end` of a name that may mean one of the program's functions */
  private candidatesIn(start: number, end: number): CompilationNameUses {
    const uses = new CompilationNameUses(this.tokens);
    for (let index = start; index < end; index++) {
      if (this.isCandidateAt(index)) uses.add(index);
    }
    return uses;
  }

  /**
   * A function defined at file scope, and the calls its body makes. Its
   * parameters are its body's own; another name in its head after its
   * declarator, as in a trailing return type, is used there.
   */
  private definition(
    start: number,
    declarator: ICompilationDeclarator,
    open: number,
    close: number,
  ): void {
    const nameIndex = declarator.name;
    const name = this.tokens.text(nameIndex);
    // The compilation defines a function by the name: no call of it is the
    // program's. In C that is its own function, or a second definition the
    // build cannot link; in C++ it may be an overload, which a call reaches
    if (this.isCandidate(name)) {
      (this.tokens.inC ? this.unitOwn : this.unitUnfollowed).add(nameIndex);
      this.defined.add(name);
    }
    const parameters = new Set(
      this.declarators.parametersOf(declarator.parameters),
    );
    const usedOtherwise = new CompilationNameUses(this.tokens);
    for (let index = start; index < open; index++) {
      if (index === nameIndex || parameters.has(index)) continue;
      if (!this.isCandidateAt(index)) continue;
      // A name in the return type is no call, and in C only a type
      if (index > nameIndex) usedOtherwise.add(index);
      else if (!this.tokens.inC) this.unitUnfollowed.add(index);
    }
    const reading = FrameworkBody.read(
      this.tokens,
      open,
      close,
      (at) => this.isCandidateAt(at),
      new Set([...parameters].map((at) => this.tokens.text(at))),
      this.overloadsSequencing,
    );
    // A body that is not read may call any name it uses, anywhere in it
    usedOtherwise.addAll(
      reading.flow === null
        ? this.candidatesIn(open + 1, close)
        : reading.usedOtherwise,
    );
    this.unfollowed.addAll(usedOtherwise);
    if (reading.flow === null) return;
    const file = this.tokens.fileOf(nameIndex);
    const split = FrameworkFlows.split(reading.flow, (call) =>
      usedOtherwise.uncredited(call, "unfollowed"),
    );
    this.callers.push({
      file,
      name,
      body: split.credited,
      uncredited: [
        ...split.uncredited,
        ...reading.callsOfOwnNames.map(
          (call): IFrameworkUncreditedCall => ({
            callee: call.callee,
            arguments: call.arguments,
            why: "local",
            file,
          }),
        ),
      ],
    });
  }
}

export default FrameworkCallScan;
