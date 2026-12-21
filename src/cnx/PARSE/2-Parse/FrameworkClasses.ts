import CompilationDeclarators from "./CompilationDeclarators";
import type CompilationTokens from "./CompilationTokens";
import CompilationWords from "./CompilationWords";
import FrameworkBody from "./FrameworkBody";
import type ICompilationDeclarator from "./types/ICompilationDeclarator";
import type IFrameworkClass from "./types/IFrameworkClass";
import type IFrameworkMember from "./types/IFrameworkMember";

/** Words that make a class's body's member declarations public, protected or private */
const ACCESS_WORDS = new Set(["public", "protected", "private"]);

/** Words in a base clause that name no base */
const BASE_CLAUSE_WORDS = new Set([...ACCESS_WORDS, "virtual"]);

/** What nothing names: the names a declaration declares where it gives none */
const NO_NAMES: readonly ICompilationDeclarator[] = [];

/**
 * ADR-015: where a C++ compilation names something a class's scope keeps
 * apart from the program's functions, so that no call outside the scope
 * reaches it by the name: a class's member, a parameter of a member
 * function's, and, in a member function's body, an unqualified use of a
 * member's name or of a local the body declares. A name a class or an
 * enumeration qualifies is its member, and so is a scoped enumeration's
 * enumerator.
 *
 * A friend is no member: its declaration declares a function of the
 * namespace around the class, which a call's arguments may find. A use
 * nothing here keeps apart is left to the reader, which takes it for a use
 * of the program's function.
 */
class FrameworkClasses {
  private readonly apart = new Set<number>();

  private readonly declarators: CompilationDeclarators;

  /** Each class whose body the compilation has, in order */
  private readonly classes: IFrameworkClass[] = [];

  /** Each class by where its body opens */
  private readonly classOpeningAt = new Map<number, IFrameworkClass>();

  /** The classes the compilation has by each name */
  private readonly classesNamed = new Map<string, IFrameworkClass[]>();

  /** The names an enumeration has: a name one qualifies is its enumerator */
  private readonly enumerationNames = new Set<string>();

  /** Where the body of each unscoped enumeration opens, whose enumerators are the scope's around it */
  private readonly unscopedEnumerationBodies = new Set<number>();

  /** The names a namespace has: a name one qualifies may be any function's */
  private readonly namespaces = new Set<string>();

  /**
   * The names the compilation gives something other than a class whose body
   * it has: a type's alias, a typedef's name, a template's parameter. A base
   * spelled with one may be any class, whose members are unknown.
   */
  private readonly namedOtherwise = new Set<string>();

  /** Each function's declarator at namespace scope, where a member function's definition outside its class may be */
  private readonly declaratorsAtNamespaceScope: ICompilationDeclarator[] = [];

  /** For each class, the names of the program's functions a use in its scope finds among its members first */
  private readonly visible = new Map<IFrameworkClass, ReadonlySet<string>>();

  private constructor(
    private readonly tokens: CompilationTokens,
    private readonly namesCandidate: (index: number) => boolean,
  ) {
    this.declarators = new CompilationDeclarators(tokens);
  }

  /**
   * Where `tokens`, a C++ compilation's, name something a class's scope
   * keeps apart from the program's functions: each a name `namesCandidate`
   * accepts, a name the program's functions may have that is no member's
   * after `.` or `->`
   */
  static apartIn(
    tokens: CompilationTokens,
    namesCandidate: (index: number) => boolean,
  ): ReadonlySet<number> {
    const classes = new FrameworkClasses(tokens, namesCandidate);
    classes.findScopes();
    for (const found of classes.classes) classes.readMembers(found);
    classes.keepQualifiedNamesApart();
    // Innermost first, so that a local class's members are kept apart before
    // the body of the member function that defines it is read
    for (const found of [...classes.classes].reverse()) {
      classes.keepMembersApart(found);
    }
    classes.keepDefinitionsOutsideClassesApart();
    return classes.apart;
  }

  // ==========================================================================
  // Scopes
  // ==========================================================================

  /**
   * Each class's body, each namespace's name, each enumeration's, each name
   * the compilation gives something else, and each function's declarator
   * at namespace scope
   */
  private findScopes(): void {
    const open: IFrameworkClass[] = [];
    // For each brace open, whether it opens a namespace's body
    const braces: boolean[] = [];
    let bracesOutsideNamespaces = 0;
    for (let index = 0; index < this.tokens.length; index++) {
      const text = this.tokens.text(index);
      if (text === "{") {
        const namespaceBody = this.opensNamespaceBody(index);
        braces.push(namespaceBody);
        if (!namespaceBody) bracesOutsideNamespaces++;
      } else if (text === "}") {
        if (braces.pop() === false) bracesOutsideNamespaces--;
      } else {
        if (bracesOutsideNamespaces === 0) this.functionAtNamespaceScope(index);
        this.scopeAt(index, open);
      }
    }
  }

  /** What the word at `index` starts, among `open`, the classes whose bodies are open there */
  private scopeAt(index: number, open: IFrameworkClass[]): void {
    const text = this.tokens.text(index);
    if (text === "namespace") this.namespaceAt(index);
    else if (text === "enum") this.enumerationAt(index);
    else if (text === "using") this.aliasAt(index);
    else if (text === "typedef") this.typedefAt(index);
    else if (text === "template") this.templateParametersAt(index);
    else if (
      CompilationWords.CLASS_KEYS.has(text) &&
      this.tokens.text(index - 1) !== "enum"
    ) {
      this.classAt(index, open);
    }
  }

  /**
   * The declarator at namespace scope whose parameter list opens at `index`,
   * or the operator function's whose name starts there
   */
  private functionAtNamespaceScope(index: number): void {
    const text = this.tokens.text(index);
    if (text === "operator") {
      const declarator = this.declarators.operatorDeclaratorAt(index);
      // A using-declaration's operator, or one whose address is taken, has no parameter list
      if (declarator.parameters >= 0) {
        this.declaratorsAtNamespaceScope.push(declarator);
      }
    } else if (
      text === "(" &&
      this.tokens.isName(index - 1) &&
      this.tokens.text(index - 1) !== "operator"
    ) {
      // A destructor's name is its class's, after `~`
      const name = this.tokens.text(index - 2) === "~" ? index - 2 : index - 1;
      this.declaratorsAtNamespaceScope.push({ name, parameters: index });
    }
  }

  /** The name an alias declaration at `keyword` gives a type, as `using Name = Type;` does */
  private aliasAt(keyword: number): void {
    const name = keyword + 1;
    const aliases =
      this.tokens.isName(name) &&
      this.tokens.text(this.pastAttributes(name + 1)) === "=";
    if (aliases) this.namedOtherwise.add(this.tokens.text(name));
  }

  /**
   * The names the typedef at `keyword` gives types, but the name of the
   * class it names, as in `typedef struct Name Name;`
   */
  private typedefAt(keyword: number): void {
    const end = this.declarationEnd(keyword);
    const named = keyword + 2;
    const ownClass =
      CompilationWords.CLASS_KEYS.has(this.tokens.text(named - 1)) &&
      this.tokens.isName(named)
        ? this.tokens.text(named)
        : null;
    for (const declarator of this.declarators.declaratorsOf(
      keyword,
      end,
      null,
    )) {
      const name = this.tokens.text(declarator.name);
      if (name !== ownClass) this.namedOtherwise.add(name);
    }
  }

  /** The parameters' names the template whose head is at `keyword` gives */
  private templateParametersAt(keyword: number): void {
    const open = keyword + 1;
    if (this.tokens.text(open) !== "<") return;
    for (const parameter of this.declarators.templateParametersOf(open)) {
      this.namedOtherwise.add(this.tokens.text(parameter));
    }
  }

  /** Where the declaration from `start` ends: its `;` outside any bracket */
  private declarationEnd(start: number): number {
    let index = start;
    while (index < this.tokens.length && this.tokens.text(index) !== ";") {
      index = this.tokens.opensBracket(index)
        ? this.tokens.closing(index) + 1
        : index + 1;
    }
    return index;
  }

  /**
   * True for the brace at `open` that opens a namespace's body or a linkage
   * block, in which what is declared is at namespace scope
   */
  private opensNamespaceBody(open: number): boolean {
    const linkage =
      this.tokens.text(open - 2) === "extern" &&
      this.tokens.text(open - 1).startsWith('"');
    if (linkage) return true;
    let index = open - 1;
    while (this.tokens.isName(index) || this.tokens.text(index) === "::") {
      if (this.tokens.text(index) === "namespace") return true;
      index--;
    }
    return false;
  }

  /** The names a namespace's head at `keyword` gives, its enclosing namespaces' included */
  private namespaceAt(keyword: number): void {
    let index = keyword + 1;
    while (this.tokens.isName(index) || this.tokens.text(index) === "::") {
      if (this.tokens.isName(index)) {
        this.namespaces.add(this.tokens.text(index));
      }
      index++;
    }
  }

  /**
   * The enumeration whose head is at `keyword`: its name, and its body's
   * enumerators. A scoped one's only its name reaches; an unscoped one's
   * are the scope's around it.
   */
  private enumerationAt(keyword: number): void {
    let index = keyword + 1;
    const scoped = CompilationWords.CLASS_KEYS.has(this.tokens.text(index));
    if (scoped) index++;
    index = this.pastAttributes(index);
    if (this.tokens.isName(index)) {
      this.enumerationNames.add(this.tokens.text(index));
      index++;
    }
    // Past the type it is based on, to its body
    while (
      this.tokens.isName(index) ||
      this.tokens.text(index) === ":" ||
      this.tokens.text(index) === "::"
    ) {
      index++;
    }
    if (this.tokens.text(index) !== "{") return;
    if (!scoped) {
      this.unscopedEnumerationBodies.add(index);
      return;
    }
    for (const enumerator of this.declarators.enumeratorsOf(index)) {
      this.keepApart(enumerator);
    }
  }

  /**
   * The class whose head is at `keyword`, if a body follows it: its name,
   * its bases, and the class around it among `open`, those whose bodies are
   * open there. An anonymous union's or structure's members are the scope's
   * around it, so it is no class of its own.
   */
  private classAt(keyword: number, open: IFrameworkClass[]): void {
    if (this.anonymousBodyAt(keyword) >= 0) return;
    let index = this.pastAttributes(keyword + 1);
    let nameAt = -1;
    while (this.tokens.isName(index) && this.tokens.text(index) !== "final") {
      nameAt = index;
      index = this.tokens.pastName(index);
      if (this.tokens.text(index) !== "::") break;
      index++;
    }
    index = this.pastAttributes(index);
    if (this.tokens.text(index) === "final") index++;
    const bases: (readonly string[])[] = [];
    if (this.tokens.text(index) === ":") index = this.basesAt(index + 1, bases);
    if (this.tokens.text(index) !== "{") return;
    while (open.length > 0 && open[open.length - 1].close < index) open.pop();
    const name = nameAt < 0 ? null : this.tokens.text(nameAt);
    const found: IFrameworkClass = {
      open: index,
      close: this.tokens.closing(index),
      name,
      nameAt,
      bases,
      enclosing: open.at(-1) ?? null,
      members: [],
      memberNames: new Set(),
    };
    open.push(found);
    this.classes.push(found);
    this.classOpeningAt.set(index, found);
    if (name !== null) {
      this.classesNamed.set(name, [...this.classesNamedBy(name), found]);
    }
  }

  /**
   * Where the body of the anonymous union or structure whose head is at
   * `keyword` opens: one with no name, after which no declarator follows;
   * -1 for none
   */
  private anonymousBodyAt(keyword: number): number {
    if (!CompilationWords.CLASS_KEYS.has(this.tokens.text(keyword))) return -1;
    const open = this.pastAttributes(keyword + 1);
    if (this.tokens.text(open) !== "{") return -1;
    const after = this.pastAttributes(this.tokens.closing(open) + 1);
    return this.tokens.text(after) === ";" ? open : -1;
  }

  /**
   * Each base the clause from `start` names, into `bases`, as its names
   * spell it, `vendor::Base` as `vendor` and `Base`; but none for a base
   * whose class a template's arguments or `decltype` give, which may be any
   * class. Where the clause ends.
   */
  private basesAt(start: number, bases: (readonly string[])[]): number {
    let index = start;
    // The names that spell the base being read, or null for one that may be any class
    let spelling: string[] | null = [];
    while (index < this.tokens.length) {
      const text = this.tokens.text(index);
      if (text === "{" || text === ";") break;
      if (text === ",") {
        if (spelling !== null && spelling.length > 0) bases.push(spelling);
        spelling = [];
      } else if (text === "<" || text === "(") {
        spelling = null;
        index = this.tokens.closing(index);
      } else if (text === "[") {
        index = this.tokens.closing(index); // an attribute
      } else if (this.tokens.isName(index) && !BASE_CLAUSE_WORDS.has(text)) {
        spelling?.push(text);
      }
      index++;
    }
    if (spelling !== null && spelling.length > 0) bases.push(spelling);
    return index;
  }

  // ==========================================================================
  // Members
  // ==========================================================================

  /** Each member declaration in the body of `scope`, and the names of the program's functions its members have */
  private readMembers(scope: IFrameworkClass): void {
    this.readMembersBetween(scope.open + 1, scope.close, scope);
    for (const member of scope.members) {
      if (member.friend) continue;
      for (const declarator of member.declarators) {
        if (this.namesCandidate(declarator.name)) {
          scope.memberNames.add(this.tokens.text(declarator.name));
        }
      }
    }
  }

  /**
   * Each member declaration from `start` to `end` in the body of `scope`;
   * an anonymous union's members are the class's own
   */
  private readMembersBetween(
    start: number,
    end: number,
    scope: IFrameworkClass,
  ): void {
    let index = start;
    while (index < end) {
      const text = this.tokens.text(index);
      const anonymous = this.anonymousBodyAt(index);
      if (ACCESS_WORDS.has(text) && this.tokens.text(index + 1) === ":") {
        index += 2;
      } else if (text === ";") {
        index++;
      } else if (anonymous >= 0) {
        const close = this.tokens.closing(anonymous);
        this.readMembersBetween(anonymous + 1, close, scope);
        index = close + 1;
      } else {
        const member = this.memberAt(index, end, scope);
        scope.members.push(member);
        index = member.end;
      }
    }
  }

  /**
   * The member declaration from `start`, before `end`, in the body of
   * `scope`: it ends at its `;`, or with the body of the function it
   * defines; any other brace, a nested type's body or an initializer's, is
   * part of it
   */
  private memberAt(
    start: number,
    end: number,
    scope: IFrameworkClass,
  ): IFrameworkMember {
    let friend = false;
    const typeNames: ICompilationDeclarator[] = [];
    let index = start;
    while (index < end && this.tokens.text(index) !== ";") {
      const text = this.tokens.text(index);
      if (text === "friend") friend = true;
      if (text === "{") {
        const defined = this.functionDefinedBy(start, index, scope);
        if (defined !== null) {
          const definitionEnd = this.declarators.definitionEnd(index);
          return {
            start,
            end: definitionEnd,
            friend,
            declarators: [defined],
            body: index,
          };
        }
        typeNames.push(...this.namesTypeGives(index));
      }
      index = this.tokens.opensBracket(index)
        ? this.tokens.closing(index) + 1
        : index + 1;
    }
    const declarators = this.declarators.declaratorsOf(
      start,
      index,
      scope.name,
    );
    return {
      start,
      end: Math.min(index + 1, end),
      friend,
      declarators: [...typeNames, ...declarators],
      body: -1,
    };
  }

  /**
   * The declarator of the function the member declaration from `start`
   * defines with the body that opens at `open`, or null for none: a
   * function's definition has the one declarator
   */
  private functionDefinedBy(
    start: number,
    open: number,
    scope: IFrameworkClass,
  ): ICompilationDeclarator | null {
    const first = this.declarators.firstDeclaratorOf(start, open, scope.name);
    const defines =
      first !== null &&
      this.declarators.namesFunction(first) &&
      this.declarators.bodyAfter(first.parameters) === open;
    return defines ? first : null;
  }

  /**
   * The names the type whose body opens at `open`, in a member
   * declaration, gives the class around it: a nested class's own, an
   * unscoped enumeration's enumerators
   */
  private namesTypeGives(open: number): readonly ICompilationDeclarator[] {
    const nested = this.classOpeningAt.get(open);
    if (nested !== undefined) {
      return nested.nameAt < 0 ? NO_NAMES : [this.declaratorAt(nested.nameAt)];
    }
    if (!this.unscopedEnumerationBodies.has(open)) return NO_NAMES;
    return this.declarators
      .enumeratorsOf(open)
      .map((enumerator) => this.declaratorAt(enumerator));
  }

  /** The declarator of a name at `index` with no parameters */
  private declaratorAt(index: number): ICompilationDeclarator {
    return { name: index, parameters: -1 };
  }

  // ==========================================================================
  // What is kept apart
  // ==========================================================================

  /** Each name a class or an enumeration qualifies, such as a member's defined outside its class */
  private keepQualifiedNamesApart(): void {
    for (let index = 0; index < this.tokens.length; index++) {
      if (
        this.isCandidateNotYetApart(index) &&
        this.classQualifying(index) !== null
      ) {
        this.keepApart(index);
      }
    }
  }

  /**
   * In the body of `scope`, each name a member declaration declares and
   * each parameter of a member function's, and each use of a member's name
   * or of a member function's own; a friend's declaration declares none of
   * these
   */
  private keepMembersApart(scope: IFrameworkClass): void {
    const members = this.visibleMembers(scope);
    for (const member of scope.members) {
      if (member.friend) continue;
      for (const declarator of member.declarators) {
        this.keepApart(declarator.name);
        if (declarator.parameters >= 0) {
          this.keepParametersApart(declarator.parameters);
        }
      }
      this.keepUsesApart(member.start, member.end, members);
      if (member.body >= 0) {
        this.keepOwnNamesApart(member.declarators[0].parameters, member.body);
      }
    }
  }

  /**
   * Each definition of a class's member function outside its class, at
   * namespace scope: its parameters, and in it each use of a member's name
   * or of one of its own
   */
  private keepDefinitionsOutsideClassesApart(): void {
    for (const { name, parameters } of this.declaratorsAtNamespaceScope) {
      const qualifier = this.classQualifying(name);
      if (qualifier === null) continue;
      const body = this.declarators.bodyAfter(parameters);
      if (body < 0) continue;
      this.keepParametersApart(parameters);
      const members = this.membersVisibleIn(qualifier);
      const end = this.declarators.definitionEnd(body);
      this.keepUsesApart(parameters, end, members);
      this.keepOwnNamesApart(parameters, body);
    }
  }

  private keepParametersApart(open: number): void {
    for (const parameter of this.declarators.parametersOf(open)) {
      this.keepApart(parameter);
    }
  }

  /**
   * From `start` to `end`, each unqualified use of one of `names`, the
   * members a use there finds first, but none of a name the code there
   * declares again; a nested class's body is read on its own
   */
  private keepUsesApart(
    start: number,
    end: number,
    names: ReadonlySet<string>,
  ): void {
    const declaredAgain = this.namesDeclaredAgain(start, end);
    for (const index of this.candidatesOutsideNestedClasses(start, end)) {
      const name = this.tokens.text(index);
      const member =
        !this.tokens.isQualified(index) &&
        names.has(name) &&
        !declaredAgain.has(name);
      if (member) this.keepApart(index);
    }
  }

  /**
   * The names the code from `start` to `end` may declare again, outside its
   * nested classes, as a namespace's functions: by a using-declaration, as
   * in `using ::name;`, or by a function's declaration in a block. Past one,
   * a use of the name means the namespace's function, not a member.
   */
  private namesDeclaredAgain(start: number, end: number): Set<string> {
    const names = new Set<string>();
    for (const index of this.candidatesOutsideNestedClasses(start, end)) {
      if (
        this.tokens.declaresInUsing(index) ||
        this.mayDeclareFunctionInBlock(index)
      ) {
        names.add(this.tokens.text(index));
      }
    }
    return names;
  }

  /**
   * True for an unqualified name at `index` that may declare a function in
   * a block: a name that may be declared, before its parameter list, as in
   * `void name(void);`, or a name in parentheses before one, as in
   * `void (name)(void);`
   */
  private mayDeclareFunctionInBlock(index: number): boolean {
    if (this.tokens.isQualified(index)) return false;
    if (this.tokens.text(index + 1) === "(") {
      return this.tokens.mayBeDeclared(index);
    }
    let before = index - 1;
    let after = index + 1;
    while (
      this.tokens.text(before) === "(" &&
      this.tokens.text(after) === ")"
    ) {
      before--;
      after++;
    }
    return before < index - 1 && this.tokens.text(after) === "(";
  }

  /** Each name of the program's functions from `start` to `end` that nothing keeps apart yet, outside the bodies of nested classes */
  private *candidatesOutsideNestedClasses(
    start: number,
    end: number,
  ): Generator<number, void, undefined> {
    let index = start;
    while (index < end) {
      const nested = this.classOpeningAt.get(index);
      if (nested !== undefined) {
        index = nested.close + 1;
        continue;
      }
      if (this.isCandidateNotYetApart(index)) yield index;
      index++;
    }
  }

  /**
   * In the body that opens at `body`, of the function whose parameter list
   * opens at `parameters`, each use of a parameter's name or of a local's
   * the body declares, where the body is read
   */
  private keepOwnNamesApart(parameters: number, body: number): void {
    const names = new Set(
      this.declarators
        .parametersOf(parameters)
        .map((parameter) => this.tokens.text(parameter)),
    );
    const reading = FrameworkBody.read(
      this.tokens,
      body,
      this.tokens.closing(body),
      (index) => this.isCandidateNotYetApart(index),
      names,
      // Only the body's own names are asked, not the order of its calls
      false,
    );
    for (const own of reading.ownNames) this.keepApart(own);
  }

  /** True for a name of the program's functions at `index` that nothing keeps apart yet */
  private isCandidateNotYetApart(index: number): boolean {
    return this.namesCandidate(index) && !this.apart.has(index);
  }

  private keepApart(index: number): void {
    if (this.namesCandidate(index)) this.apart.add(index);
  }

  // ==========================================================================
  // Names
  // ==========================================================================

  /**
   * The name of the class or the enumeration that qualifies the name at
   * `index`, which is its member, a template's arguments after it aside;
   * null where none does, or where a namespace has the name too
   */
  private classQualifying(index: number): string | null {
    if (!this.tokens.isQualified(index)) return null;
    let before = this.tokens.text(index - 1) === "::" ? index - 2 : index - 3;
    if (this.tokens.text(before) === ">") {
      before = this.tokens.opening(before) - 1;
    }
    const qualifier = this.tokens.text(before);
    const isClass =
      (this.classesNamed.has(qualifier) ||
        this.enumerationNames.has(qualifier)) &&
      !this.namespaces.has(qualifier);
    return isClass ? qualifier : null;
  }

  /**
   * The names of the program's functions a use in a member function of the
   * class named `name` finds among members first: of each class by the
   * name, those all of them have
   */
  private membersVisibleIn(name: string): ReadonlySet<string> {
    return this.membersOfEachClass([name], (found) =>
      this.visibleMembers(found),
    );
  }

  /**
   * The names of the program's functions a use in the scope of `scope`
   * finds among members first: its own, its bases', and the enclosing
   * classes'
   */
  private visibleMembers(scope: IFrameworkClass): ReadonlySet<string> {
    const known = this.visible.get(scope);
    if (known !== undefined) return known;
    const names = new Set(this.inheritedMembers(scope, new Set()));
    if (scope.enclosing !== null) {
      for (const name of this.visibleMembers(scope.enclosing)) names.add(name);
    }
    this.visible.set(scope, names);
    return names;
  }

  /**
   * The names of the program's functions `scope`'s members have, its
   * bases' included. A base the compilation names more than one class by
   * gives those all of them have; `reading` holds the classes being read,
   * so that bases that name each other end.
   */
  private inheritedMembers(
    scope: IFrameworkClass,
    reading: Set<IFrameworkClass>,
  ): ReadonlySet<string> {
    const names = new Set(scope.memberNames);
    if (reading.has(scope)) return names;
    reading.add(scope);
    for (const base of scope.bases) {
      const inherited = this.membersOfEachClass(base, (found) =>
        this.inheritedMembers(found, reading),
      );
      for (const name of inherited) names.add(name);
    }
    return names;
  }

  /**
   * The names `membersOf` gives that each class `spelling` may name has,
   * as `vendor`, `Base` spell `vendor::Base`: none where a name in it names
   * something other than a class whose body the compilation has, which may
   * be any class
   */
  private membersOfEachClass(
    spelling: readonly string[],
    membersOf: (found: IFrameworkClass) => ReadonlySet<string>,
  ): ReadonlySet<string> {
    if (spelling.some((name) => this.namedOtherwise.has(name))) {
      return new Set();
    }
    const name = spelling[spelling.length - 1];
    return FrameworkClasses.common(this.classesNamedBy(name).map(membersOf));
  }

  /** The classes the compilation has by the name `name`: none, one, or one in each of several scopes */
  private classesNamedBy(name: string): readonly IFrameworkClass[] {
    return this.classesNamed.get(name) ?? [];
  }

  /** The names each of `sets` has; none for no sets */
  private static common(
    sets: readonly ReadonlySet<string>[],
  ): ReadonlySet<string> {
    const [first, ...others] = sets;
    if (first === undefined) return new Set();
    return new Set(
      [...first].filter((name) => others.every((set) => set.has(name))),
    );
  }

  /** Where the token after the attributes from `start` is: `[[...]]`, `__attribute__((...))`, `alignas(...)` */
  private pastAttributes(start: number): number {
    let index = start;
    for (;;) {
      const text = this.tokens.text(index);
      if (text === "[" && this.tokens.text(index + 1) === "[") {
        index = this.tokens.closing(index) + 1;
      } else if (
        CompilationWords.NOT_DECLARING.has(text) &&
        this.tokens.text(index + 1) === "("
      ) {
        index = this.tokens.closing(index + 1) + 1;
      } else {
        return index;
      }
    }
  }
}

export default FrameworkClasses;
