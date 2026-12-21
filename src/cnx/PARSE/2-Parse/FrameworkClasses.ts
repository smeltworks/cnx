import CompilationDeclarators from "./CompilationDeclarators";
import type CompilationTokens from "./CompilationTokens";
import CompilationWords from "./CompilationWords";
import FrameworkBody from "./FrameworkBody";
import type ICompilationDeclarator from "./types/ICompilationDeclarator";
import type IFrameworkClass from "./types/IFrameworkClass";
import type IFrameworkClassReading from "./types/IFrameworkClassReading";
import type IFrameworkMember from "./types/IFrameworkMember";
import type IFrameworkNamespace from "./types/IFrameworkNamespace";
import type IFrameworkTypeDeclaration from "./types/IFrameworkTypeDeclaration";
import type TFrameworkTypeLookup from "./types/TFrameworkTypeLookup";

/** Words that make a class's body's member declarations public, protected or private */
const ACCESS_WORDS = new Set(["public", "protected", "private"]);

/** Words in a base clause that name no base */
const BASE_CLAUSE_WORDS = new Set([...ACCESS_WORDS, "virtual"]);

/** What nothing names: the names a declaration declares where it gives none */
const NO_NAMES: readonly ICompilationDeclarator[] = [];

/** The names of the namespaces that hide a declaration at file scope from a use there: none */
const NO_NAMESPACES: readonly string[] = [];

/** A linkage block, as `extern "C" { ... }` is: its declarations are the scope's around it */
const LINKAGE_BLOCK: IFrameworkNamespace = {
  names: NO_NAMESPACES,
  hides: false,
};

/** What a template's parameter is: any type, which only the template's own scope finds */
const TEMPLATE_PARAMETER: IFrameworkTypeDeclaration = {
  spelling: null,
  namespaces: null,
};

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
   * spelled with one may be any class, whose members are unknown. Each has
   * each declaration that gives it a type: where that spells the type, and
   * the namespaces that hide it from a use at file scope.
   */
  private readonly namedOtherwise = new Map<
    string,
    readonly IFrameworkTypeDeclaration[]
  >();

  /** The names of the namespaces a using-directive brings to the scope it is in, those that qualify one included */
  private readonly namespacesUsed = new Set<string>();

  /** The names a using-declaration brings from a namespace to the scope it is in */
  private readonly namesUsingDeclares = new Set<string>();

  /** True where a namespace's alias names a namespace, which a using-directive may then bring by the alias's name */
  private namespaceAliased = false;

  /**
   * For each lookup, and each name asked about, whether the compilation
   * proves each type the lookup may find by the name no array; false while
   * that is being found
   */
  private readonly provenNoArray: Record<
    TFrameworkTypeLookup,
    Map<string, boolean>
  > = { "at file scope": new Map(), "in any scope": new Map() };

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
   * after `.` or `->`; and the names they prove name no array
   */
  static read(
    tokens: CompilationTokens,
    namesCandidate: (index: number) => boolean,
  ): IFrameworkClassReading {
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
    return {
      apart: classes.apart,
      namesProvenNoArray: classes.namesProvenNoArray("at file scope"),
      qualifiedNamesProvenNoArray: classes.namesProvenNoArray("in any scope"),
    };
  }

  // ==========================================================================
  // Scopes
  // ==========================================================================

  /**
   * Each class's body, each namespace's name, each enumeration's, each name
   * the compilation gives something else, what each using-directive and
   * using-declaration brings, and each function's declarator at namespace
   * scope
   */
  private findScopes(): void {
    const open: IFrameworkClass[] = [];
    // For each brace open, the namespace or the linkage block it opens, or null for a brace of another kind
    const braces: (IFrameworkNamespace | null)[] = [];
    let bracesOutsideNamespaces = 0;
    // Where the last part of a declaration at namespace scope that declares no function ends, which no function's declarator is in
    let partDeclaringNoFunctionEnd = -1;
    for (let index = 0; index < this.tokens.length; index++) {
      const text = this.tokens.text(index);
      if (text === "{") {
        const opened = this.namespaceOpenedAt(index);
        braces.push(opened);
        if (opened === null) bracesOutsideNamespaces++;
      } else if (text === "}") {
        if (braces.pop() === null) bracesOutsideNamespaces--;
      } else {
        if (
          bracesOutsideNamespaces === 0 &&
          index > partDeclaringNoFunctionEnd
        ) {
          this.functionAtNamespaceScope(index);
          partDeclaringNoFunctionEnd =
            this.declarators.endOfPartDeclaringNoFunction(index);
        }
        this.scopeAt(index, open, braces);
      }
    }
  }

  /**
   * What the word at `index` starts, among `open`, the classes whose bodies
   * are open there, and `braces`, the namespaces and the linkage blocks
   */
  private scopeAt(
    index: number,
    open: IFrameworkClass[],
    braces: readonly (IFrameworkNamespace | null)[],
  ): void {
    const text = this.tokens.text(index);
    if (text === "namespace") this.namespaceAt(index);
    else if (text === "enum") this.enumerationAt(index);
    else if (text === "using") {
      this.usingAt(index, this.namespacesAround(index, open, braces));
    } else if (text === "typedef") {
      this.typedefAt(index, this.namespacesAround(index, open, braces));
    } else if (text === "template") this.templateParametersAt(index);
    else if (
      CompilationWords.CLASS_KEYS.has(text) &&
      this.tokens.text(index - 1) !== "enum"
    ) {
      this.classAt(index, open);
    }
  }

  /**
   * The function's declarator at namespace scope whose name is at `index`:
   * an operator function's, or one a parameter list follows, past the
   * attributes between them
   */
  private functionAtNamespaceScope(index: number): void {
    if (!this.tokens.isName(index)) return;
    const declarator =
      this.tokens.text(index) === "operator"
        ? this.declarators.operatorDeclaratorAt(index)
        : this.declaratorNamedAt(index);
    // A using-declaration's operator, or one whose address is taken, has no parameter list
    if (declarator.parameters >= 0) {
      this.declaratorsAtNamespaceScope.push(declarator);
    }
  }

  /** The declarator whose name is at `index`, with the parameter list after it if any; a destructor's at its `~` */
  private declaratorNamedAt(index: number): ICompilationDeclarator {
    const name = this.tokens.text(index - 1) === "~" ? index - 1 : index;
    return { name, parameters: this.declarators.parameterListAfter(index) };
  }

  /**
   * What the `using` at `keyword`, in `namespaces`, gives: a
   * using-directive brings its namespaces, an alias declaration gives its
   * name a type, and a using-declaration brings its names from a namespace
   */
  private usingAt(keyword: number, namespaces: readonly string[] | null): void {
    this.namespacesBroughtBy(keyword);
    this.aliasAt(keyword, namespaces);
    this.namesBroughtBy(keyword);
  }

  /** The namespaces the using-directive at `keyword` brings, those that qualify one included, as `outer` in `using namespace outer::vendor;` */
  private namespacesBroughtBy(keyword: number): void {
    if (this.tokens.text(keyword + 1) !== "namespace") return;
    for (const name of this.namesJoinedFrom(keyword + 2)) {
      this.namespacesUsed.add(this.tokens.text(name));
    }
  }

  /**
   * The name an alias declaration at `keyword`, in `namespaces`, gives a
   * type, as `using Name = Type;` does, and the type it spells
   */
  private aliasAt(keyword: number, namespaces: readonly string[] | null): void {
    const name = keyword + 1;
    const equals = this.tokens.pastAttributes(name + 1);
    if (this.tokens.isName(name) && this.tokens.text(equals) === "=") {
      const end = this.declarationEnd(equals);
      const spelling = this.declarators.typeIdSpelling(equals + 1, end);
      this.namesType(name, { spelling, namespaces });
    }
  }

  /**
   * The names the using-declaration at `keyword` brings from a namespace,
   * but none it brings from the global one, as `using ::name;` does
   */
  private namesBroughtBy(keyword: number): void {
    const end = this.declarationEnd(keyword);
    for (let index = keyword + 1; index < end; index++) {
      if (
        this.tokens.declaresInUsing(index) &&
        this.tokens.text(index - 2) !== "using"
      ) {
        this.namesUsingDeclares.add(this.tokens.text(index));
      }
    }
  }

  /**
   * The names the typedef at `keyword`, in `namespaces`, gives types, but
   * the name of the class it names, as in `typedef struct Name Name;`, and
   * where it spells the type it gives each
   */
  private typedefAt(
    keyword: number,
    namespaces: readonly string[] | null,
  ): void {
    const end = this.declarationEnd(keyword);
    const named = keyword + 2;
    const ownClass =
      CompilationWords.CLASS_KEYS.has(this.tokens.text(named - 1)) &&
      this.tokens.isName(named)
        ? this.tokens.text(named)
        : null;
    const start = this.specifiersBefore(keyword);
    for (const { name, spelling } of this.declarators.typeNamesOf(start, end)) {
      if (this.tokens.text(name) !== ownClass) {
        this.namesType(name, { spelling, namespaces });
      }
    }
  }

  /**
   * Where the declaration whose word `typedef` is at `keyword` starts: at
   * the specifiers it may have before the word, the `::` between their
   * names included, as `unsigned int` in `unsigned int typedef Pins[4];`,
   * and `struct vendor::Item` in `struct vendor::Item typedef Alias;`,
   * whose key proves the type no array
   */
  private specifiersBefore(keyword: number): number {
    let start = keyword;
    while (
      this.tokens.isName(start - 1) ||
      this.tokens.text(start - 1) === "::"
    ) {
      start--;
    }
    return start;
  }

  /** The parameters' names the template whose head is at `keyword` gives, each of which may name any type */
  private templateParametersAt(keyword: number): void {
    const open = keyword + 1;
    if (this.tokens.text(open) !== "<") return;
    for (const parameter of this.declarators.templateParametersOf(open)) {
      this.namesType(parameter, TEMPLATE_PARAMETER);
    }
  }

  /** That `declaration` gives the name at `name` a type */
  private namesType(
    name: number,
    declaration: IFrameworkTypeDeclaration,
  ): void {
    const text = this.tokens.text(name);
    this.namedOtherwise.set(text, [
      ...this.typeDeclarationsOf(text),
      declaration,
    ]);
  }

  /**
   * The names of the namespaces around the declaration at `index` that
   * hide it from a use at file scope, among `braces`, the namespaces and
   * the linkage blocks open there: none where none does, as an inline
   * namespace, an unnamed one and a linkage block do not; null in the body
   * of a class among `open`, which only a use in its scope finds
   */
  private namespacesAround(
    index: number,
    open: readonly IFrameworkClass[],
    braces: readonly (IFrameworkNamespace | null)[],
  ): readonly string[] | null {
    // A class whose body closed before `index` is no longer open, and no declaration is in a class's head
    if (open.some((found) => index < found.close)) return null;
    const around = braces.filter((brace) => brace !== null);
    return around.some((enclosing) => enclosing.hides)
      ? around.flatMap((enclosing) => enclosing.names)
      : NO_NAMESPACES;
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
   * The namespace whose body the brace at `open` opens, or the linkage
   * block it opens, in which what is declared is at namespace scope; null
   * for a brace of another kind
   */
  private namespaceOpenedAt(open: number): IFrameworkNamespace | null {
    const linkage =
      this.tokens.text(open - 2) === "extern" &&
      this.tokens.text(open - 1).startsWith('"');
    if (linkage) return LINKAGE_BLOCK;
    let index = open - 1;
    while (this.tokens.isName(index) || this.tokens.text(index) === "::") {
      if (this.tokens.text(index) === "namespace") {
        return this.namespaceHeadAt(index);
      }
      index--;
    }
    return null;
  }

  /**
   * The names a namespace's head at `keyword` spells, its enclosing
   * namespaces' included, and whether it hides the declarations in its
   * body from a use at file scope: a namespace hides them but where
   * `inline` comes before `namespace`, as in `inline namespace v1`. The
   * first name of a head such as `namespace vendor::inline v1` is never an
   * inline namespace's, and an unnamed namespace has no name to hide them by.
   */
  private namespaceHeadAt(keyword: number): IFrameworkNamespace {
    const names = [...this.namesJoinedFrom(keyword + 1)].map((index) =>
      this.tokens.text(index),
    );
    return { names, hides: this.tokens.text(keyword - 1) !== "inline" };
  }

  /**
   * The names a namespace's head at `keyword` gives, its enclosing
   * namespaces' included; and whether it is a namespace's alias, whose name
   * a using-directive may then bring any namespace by
   */
  private namespaceAt(keyword: number): void {
    for (const name of this.namespaceHeadAt(keyword).names) {
      this.namespaces.add(name);
    }
    if (this.tokens.text(keyword + 2) === "=") this.namespaceAliased = true;
  }

  /** Where each name is among the names and the `::` from `start`, as `outer` and `vendor` are in `outer::vendor` */
  private *namesJoinedFrom(start: number): Generator<number, void, undefined> {
    let index = start;
    while (this.tokens.isName(index) || this.tokens.text(index) === "::") {
      if (this.tokens.isName(index)) yield index;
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
    index = this.tokens.pastAttributes(index);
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
    let index = this.tokens.pastAttributes(keyword + 1);
    let nameAt = -1;
    while (this.tokens.isName(index) && this.tokens.text(index) !== "final") {
      nameAt = index;
      index = this.tokens.pastName(index);
      if (this.tokens.text(index) !== "::") break;
      index++;
    }
    index = this.tokens.pastAttributes(index);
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
    const open = this.tokens.pastAttributes(keyword + 1);
    if (this.tokens.text(open) !== "{") return -1;
    const after = this.tokens.pastAttributes(this.tokens.closing(open) + 1);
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
   * a block: a name that may be declared, before its parameter list and the
   * attributes before it, as in `void name(void);` and
   * `void name [[deprecated]] (void);`, or a name in parentheses before one,
   * as in `void (name)(void);`
   */
  private mayDeclareFunctionInBlock(index: number): boolean {
    if (this.tokens.isQualified(index)) return false;
    if (this.declarators.parameterListAfter(index) >= 0) {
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

  /** Each declaration that gives `name` a type other than a class's whose body the compilation has */
  private typeDeclarationsOf(
    name: string,
  ): readonly IFrameworkTypeDeclaration[] {
    return this.namedOtherwise.get(name) ?? [];
  }

  /**
   * The names the compilation proves name no array where `lookup` finds the
   * types a use may mean by one: of its classes, its enumerations and the
   * types it names otherwise
   */
  private namesProvenNoArray(
    lookup: TFrameworkTypeLookup,
  ): ReadonlySet<string> {
    const names = [
      ...this.namedOtherwise.keys(),
      ...this.classesNamed.keys(),
      ...this.enumerationNames,
    ];
    return new Set(names.filter((name) => this.namesNoArray(name, lookup)));
  }

  /**
   * True when each type `lookup` may find by the name `name` is proven no
   * array: a class's, an enumeration's, or one a typedef or an alias
   * declaration spells as a type proven no array. False for a name it finds
   * no type by, and for one whose type is spelled by the name itself.
   */
  private namesNoArray(name: string, lookup: TFrameworkTypeLookup): boolean {
    const known = this.provenNoArray[lookup];
    const found = known.get(name);
    if (found !== undefined) return found;
    known.set(name, false);
    const declarations = this.typeDeclarationsOf(name).filter(
      (declaration) =>
        lookup === "in any scope" || this.isFoundAtFileScope(name, declaration),
    );
    const named =
      declarations.length > 0 ||
      this.classesNamed.has(name) ||
      this.enumerationNames.has(name);
    const proven =
      named &&
      declarations.every((declaration) =>
        this.declaresTypeProvenNoArray(declaration),
      );
    known.set(name, proven);
    return proven;
  }

  /**
   * True for `declaration` of the name `name` that a use at file scope may
   * find by the name alone: one at file scope, or one in a namespace a
   * using-directive may bring there, or a namespace's alias may, or a
   * using-declaration of the name may
   */
  private isFoundAtFileScope(
    name: string,
    { namespaces }: IFrameworkTypeDeclaration,
  ): boolean {
    if (namespaces === null) return false;
    return (
      namespaces.length === 0 ||
      this.namespaceAliased ||
      this.namesUsingDeclares.has(name) ||
      namespaces.some((around) => this.namespacesUsed.has(around))
    );
  }

  /**
   * True for the type `declaration` spells proven no array, each name in its
   * spelling found where the declaration is: alone at file scope for one
   * there, in any scope for one a qualifier qualifies or one in a
   * namespace's body or a class's, which may find a type in it or around it
   */
  private declaresTypeProvenNoArray({
    spelling,
    namespaces,
  }: IFrameworkTypeDeclaration): boolean {
    if (spelling === null) return false;
    const lookupAlone: TFrameworkTypeLookup =
      namespaces?.length === 0 ? "at file scope" : "in any scope";
    return this.declarators.declaresTypeProvenNoArray(
      spelling,
      (typeName, qualified) =>
        this.namesNoArray(typeName, qualified ? "in any scope" : lookupAlone),
    );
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
}

export default FrameworkClasses;
