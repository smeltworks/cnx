import type CompilationTokens from "./CompilationTokens";
import CompilationWords from "./CompilationWords";
import type ICompilationDeclarator from "./types/ICompilationDeclarator";
import type ICompilationParameter from "./types/ICompilationParameter";
import type ICompilationTypeDeclarator from "./types/ICompilationTypeDeclarator";
import type ICompilationTypeName from "./types/ICompilationTypeName";
import type ICompilationTypeSpelling from "./types/ICompilationTypeSpelling";
import type TNamesNoArray from "./types/TNamesNoArray";

/** A parameter's own `const` and `volatile`, which C++ leaves out of its function's type where they are top-level */
const QUALIFIERS = new Set(["const", "volatile"]);

/** The qualifiers a pointer's mark may have after it: `const`, `volatile`, and their other words */
const POINTER_QUALIFIERS = new Set([
  ...QUALIFIERS,
  "restrict",
  "__restrict",
  "__restrict__",
  "__volatile__",
]);

/**
 * Words that name nothing of a declaration's own: a qualifier's, a
 * specifier's, the word a tag follows, a word an operand follows
 */
const NAMING_NOTHING = new Set([
  ...POINTER_QUALIFIERS,
  "static",
  "extern",
  "inline",
  "__inline",
  "__inline__",
  "virtual",
  "explicit",
  "mutable",
  "register",
  "constexpr",
  "consteval",
  "constinit",
  "thread_local",
  "_Thread_local",
  "__thread",
  "friend",
  "typedef",
  "_Noreturn",
  "enum",
  ...CompilationWords.CLASS_KEYS,
  ...CompilationWords.BEFORE_AN_OPERAND,
]);

/** Words whose parenthesized operand gives a type */
const TYPE_OPERATORS = new Set([
  "decltype",
  "typeof",
  "__typeof__",
  "__typeof",
  "typeof_unqual",
  "__typeof_unqual__",
  "_Atomic",
  "_BitInt",
  "__underlying_type",
]);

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

/**
 * Specifiers a condition in parentheses may follow, which declares nothing:
 * a conditional `explicit`'s, before a constructor's or a conversion
 * function's declarator
 */
const CONDITIONAL_SPECIFIERS = new Set(["explicit"]);

/** Marks of a pointer, a reference, a block: what makes the parentheses around them a declarator's */
const DECLARATOR_MARKS = new Set([...CompilationWords.POINTER_MARKS, "^"]);

/**
 * Marks a declaration may have before a declarator's name: those of a
 * pointer and the like, a qualifier's `::`, a destructor's `~`, an
 * attribute's brackets, a type's body. A pack's `...` may come there as
 * well; a `.` alone, which a member's name follows, may not.
 */
const BEFORE_A_DECLARATOR = new Set([...DECLARATOR_MARKS, "::", "~", "[", "{"]);

/**
 * What may follow a declarator's name: a function's parameters, an array's
 * bound, an initializer, a bit-field's width, the next declarator, the
 * declaration's end, or an attribute
 */
const AFTER_A_DECLARATOR = new Set([
  "(",
  "[",
  "=",
  "{",
  ":",
  ",",
  ";",
  ...CompilationWords.NOT_DECLARING,
]);

/** What ends a function's head where no body follows it */
const NO_BODY = new Set([";", "=", "}", ","]);

/**
 * ADR-015: the names a C or C++ declaration declares, read from its tokens:
 * its declarators, and the parameters a function's list declares. A name is
 * a declarator here only where the declaration proves it one: after a type,
 * before what may follow a declarator. Where it proves none, none is found,
 * and every name the declaration uses is taken for a use.
 */
class CompilationDeclarators {
  constructor(private readonly tokens: CompilationTokens) {}

  /**
   * The declarators of a class's member declaration from `start` to `end`:
   * the first after the type the declaration begins with, each later one
   * after a comma at the top level. Parentheses with no mark in them group
   * a declarator's name only where a function's parameter list follows
   * them, as in `void (setup)(void);`: a deduction guide's list, as in
   * `Inner(Lamp) -> Inner<Lamp>;`, holds a name no list follows. A function
   * named `ownClass` there is its constructor.
   */
  memberDeclaratorsOf(
    start: number,
    end: number,
    ownClass: string | null,
  ): ICompilationDeclarator[] {
    const declarators: ICompilationDeclarator[] = [];
    let typed = false;
    for (const [from, to] of this.itemsOf(start, end)) {
      const declarator =
        this.declaratorOf(from, to, typed, ownClass, false) ??
        this.functionDeclaratorOf(from, to, typed, ownClass);
      if (declarator === null) break;
      declarators.push(declarator);
      typed = true;
    }
    return declarators;
  }

  /**
   * The declarator of the function the declaration from `start` defines
   * with the body that opens at `open`, or null for none: the one it may
   * declare a function by, whose parameter list the body follows. A
   * function named `ownClass` there is its constructor.
   */
  functionDefinedBy(
    start: number,
    open: number,
    ownClass: string | null,
  ): ICompilationDeclarator | null {
    const declarator = this.functionDeclaredBy(start, open, ownClass);
    const defines =
      declarator !== null && this.bodyAfter(declarator.parameters) === open;
    return defines ? declarator : null;
  }

  /**
   * The declarator the declaration from `start` to `end` may declare a
   * function by, or null for none: its first, for a function's definition
   * has the one, and one a function's parameter list follows, not a
   * pointer's to one. Parentheses before its name are read as grouping it,
   * as they do in `void (Board::run)() {` and in `void (setup)(void);`.
   * Where no body follows, the list may yet be an object's initializer, as
   * it is in `Lamp (setup)(level);` when `level` is a value: that is for
   * the caller to tell. A function named `ownClass` there is its
   * constructor.
   */
  functionDeclaredBy(
    start: number,
    end: number,
    ownClass: string | null,
  ): ICompilationDeclarator | null {
    return this.functionOnly(this.firstDeclaratorOf(start, end, ownClass));
  }

  /**
   * The first declarator of the declaration from `start` to `end`, or null
   * for none it proves. Parentheses with no mark in them before its name
   * are read as grouping it, as they do in C, which has no initializer in
   * parentheses: in `static handler_t (setup) = idle;` as in
   * `void (setup)(void);`. A function named `ownClass` there is its
   * constructor.
   */
  firstDeclaratorOf(
    start: number,
    end: number,
    ownClass: string | null,
  ): ICompilationDeclarator | null {
    const [[from, to]] = this.itemsOf(start, end);
    return this.declaratorOf(from, to, false, ownClass, true);
  }

  /**
   * The commas at the top level of the declaration from `start` to `end`,
   * which separate its declarators; none where it proves no first
   * declarator, as an expression, whose commas separate operands, does
   */
  declaratorCommasOf(start: number, end: number): number[] {
    if (
      !this.mayStartWithType(start) ||
      this.firstDeclaratorOf(start, end, null) === null
    ) {
      return [];
    }
    return [...this.itemsOf(start, end)].slice(0, -1).map(([, comma]) => comma);
  }

  /**
   * True where the declaration from `start` may start with its type: past
   * its attributes, at a word that may spell one or start a declaration
   * before one, past the names that qualify it. A statement that starts
   * with a parenthesis or a mark has no type before them, so it is an
   * expression, as `(pin) = 1, setup();` is; and so is one whose first
   * name, its qualifiers past, names no type in the compilation, as
   * `blink(pin), setup();` is where only a function is named `blink`.
   */
  private mayStartWithType(start: number): boolean {
    const word = this.lastWordOf(this.tokens.pastAttributes(start));
    return word >= 0 && this.maySpellType(word);
  }

  /**
   * Where the last word of the qualified name at `index` is, as `Lamp` is
   * of `::vendor::Lamp<int>`, past the template arguments of each name
   * that qualifies it; -1 where no name is there
   */
  private lastWordOf(index: number): number {
    let word = this.tokens.text(index) === "::" ? index + 1 : index;
    while (this.tokens.isName(word)) {
      const past = this.tokens.pastName(word);
      if (this.tokens.text(past) !== "::") return word;
      word = past + 1;
    }
    return -1;
  }

  /**
   * True for the word at `index` that may spell a type, or start a
   * declaration before one: a word of a specifier, a qualifier, or a
   * type, as `unsigned` and `decltype` are, or a name the compilation may
   * give a type; but no word only an operand follows, as `sizeof`
   */
  private maySpellType(index: number): boolean {
    const word = this.tokens.text(index);
    if (BEFORE_AN_OPERAND_ONLY.has(word)) return false;
    return (
      !this.canNameDeclarator(index) ||
      TYPE_OPERATORS.has(word) ||
      this.tokens.mayNameType(index)
    );
  }

  /**
   * The declarator in the item from `start` to `end` where it is a
   * function's, whose parameter list follows its name past the parentheses
   * around nothing but it, or null for none. Parentheses with no mark in
   * them are read as grouping the name, as they do in `void (setup)(void)`.
   * `typed` and `ownClass` as `declaratorOf` takes them.
   */
  private functionDeclaratorOf(
    start: number,
    end: number,
    typed: boolean,
    ownClass: string | null,
  ): ICompilationDeclarator | null {
    return this.functionOnly(
      this.declaratorOf(start, end, typed, ownClass, true),
    );
  }

  /** `declarator` where it is a function's, as `namesFunction` tells; null for any other */
  private functionOnly(
    declarator: ICompilationDeclarator | null,
  ): ICompilationDeclarator | null {
    return declarator !== null && this.namesFunction(declarator)
      ? declarator
      : null;
  }

  /** Where the names the parameter list at `open` declares are */
  parametersOf(open: number): number[] {
    const names: number[] = [];
    for (const { declarator } of this.parametersIn(open)) {
      if (declarator !== null) names.push(declarator.name);
    }
    return names;
  }

  /**
   * The types the parameter list at `open` declares, spelled as its tokens
   * spell them, without what C++ leaves out of a function's type: each
   * parameter's name and default argument, the names in a parameter list its
   * declarator has, and its top-level `const` and `volatile`; and `(void)`
   * as `()`. `namesNoArray` is true for a name the compilation proves names
   * no array: a `const` before a name that may be an array's qualifies its
   * elements, and is no top-level one. Two declarations whose lists spell
   * the same types declare one function; lists spelled otherwise, as
   * `const int *` and `int const *` are, may declare overloads.
   */
  parameterTypesOf(open: number, namesNoArray: TNamesNoArray): string {
    const types = [...this.parametersIn(open)].map((parameter) =>
      this.parameterTypeOf(parameter, namesNoArray),
    );
    const spelled = types.join(", ");
    return spelled === "void" ? "" : spelled;
  }

  /** The type `parameter` declares, spelled as `parameterTypesOf` spells each */
  private parameterTypeOf(
    { from, to, declarator }: ICompilationParameter,
    namesNoArray: TNamesNoArray,
  ): string {
    const end = this.defaultArgumentAt(from, to);
    const topLevel = this.topLevelQualifiersOf(
      from,
      end,
      declarator,
      namesNoArray,
    );
    const words: string[] = [];
    let index = from;
    while (index < end) {
      if (index === declarator?.parameters) {
        // The list of a function or of a pointer to one: its names are no part of the type either
        const types = this.parameterTypesOf(index, namesNoArray);
        words.push(types === "" ? "( )" : `( ${types} )`);
        index = this.tokens.closing(index) + 1;
        continue;
      }
      if (index !== declarator?.name && !topLevel.has(index)) {
        words.push(this.tokens.text(index));
      }
      index++;
    }
    return words.join(" ");
  }

  /**
   * Where the `const` and `volatile` that qualify the parameter from `from`
   * to `end` itself are, which C++ leaves out of its function's type: a
   * pointer's own after its `*`, as in `char *const name`, or a value's, as
   * in `const int pin`, where all before the name spells a type proven no
   * array; none for a reference, an array, a function, a declarator in
   * parentheses, or a type that may be an array, as `const Pins pins` may
   * be, whose qualifiers are another type's
   */
  private topLevelQualifiersOf(
    from: number,
    end: number,
    declarator: ICompilationDeclarator | null,
    namesNoArray: TNamesNoArray,
  ): ReadonlySet<number> {
    const named = declarator?.name ?? end;
    if (declarator !== null) {
      const after = this.tokens.text(this.tokens.pastAttributes(named + 1));
      if (after === "[" || this.namesFunction(declarator)) return new Set();
    }
    let before = named - 1;
    while (before >= from && QUALIFIERS.has(this.tokens.text(before))) {
      before--;
    }
    const mark = this.tokens.text(before);
    if (mark === "*" || mark === "^") {
      return new Set(this.placesBetween(before + 1, named));
    }
    return this.spellsTypeProvenNoArray(from, named, namesNoArray)
      ? this.qualifiersOutsideGroups(from, named)
      : new Set();
  }

  /** Each place from `from` up to `to` */
  private *placesBetween(
    from: number,
    to: number,
  ): Generator<number, void, undefined> {
    for (let index = from; index < to; index++) yield index;
  }

  /**
   * True for the tokens from `from` up to `to` that spell a type proven no
   * array and nothing of a declarator, so that each `const` and `volatile`
   * among them qualifies that type itself: a fundamental type, as
   * `unsigned int` is; a class or an enumeration its key names, as
   * `struct Board` does, with its body if it has one; or a type by a name
   * `namesNoArray` is true for, where a use spells it as it is spelled
   * there: alone, as `count_t`, or past the names that qualify it, as in
   * `vendor::count_t`. A specifier's word, as `typedef` in
   * `int typedef count_t;`, names no type. A template's arguments or a
   * type's operand may give an array, as `decltype(pins)` may, and prove
   * none.
   */
  private spellsTypeProvenNoArray(
    from: number,
    to: number,
    namesNoArray: TNamesNoArray,
  ): boolean {
    let keyed = false;
    let typeName = "";
    let qualified = false;
    let index = this.tokens.pastAttributes(from);
    while (index < to) {
      const text = this.tokens.text(index);
      if (text === "{") {
        // The body of the class or the enumeration a key before it names
        index = this.tokens.closing(index);
      } else if (CompilationWords.TYPE_KEYS.has(text)) {
        keyed = true;
      } else if (this.tokens.isName(index)) {
        if (!NAMING_NOTHING.has(text)) {
          typeName = text;
          qualified = this.tokens.text(index - 1) === "::";
        }
      } else if (text !== "::") {
        return false;
      }
      index = this.tokens.pastAttributes(index + 1);
    }
    return (
      keyed ||
      CompilationWords.FUNDAMENTAL_TYPES.has(typeName) ||
      namesNoArray(typeName, qualified)
    );
  }

  /**
   * The names the typedef from `start` to `end` gives types, each with
   * where it spells the type: the specifiers before its first declarator,
   * which each declarator shares, and the name's own declarator, which may
   * make another type of theirs. Once a declarator is not read here, as
   * `(Pins)[4]` is not, each name from it on is given a type the typedef
   * does not spell, which may be any.
   */
  typeNamesOf(start: number, end: number): ICompilationTypeName[] {
    const names: ICompilationTypeName[] = [];
    let specifiersEnd = -1;
    for (const [from, to] of this.itemsOf(start, end)) {
      const first = specifiersEnd < 0;
      const declarator = this.declaratorOf(from, to, !first, null, false);
      if (declarator === null) {
        const unread = first ? this.pastTypeName(from, to) : from;
        names.push(...this.namesUnreadDeclaratorsMayDeclare(unread, end));
        break;
      }
      const { name } = declarator;
      if (first) specifiersEnd = this.specifiersEnd(from, to, name);
      names.push({
        name,
        spelling: {
          from: start,
          to: specifiersEnd,
          declarator: { from: first ? specifiersEnd : from, to, name },
        },
      });
    }
    return names;
  }

  /**
   * Where the type-id from `start` to `end`, as an alias declaration has
   * after its `=`, spells its type: its specifiers, and the declarator
   * after them, which declares no name, as `(*)(int)` in `void (*)(int)`
   */
  typeIdSpelling(start: number, end: number): ICompilationTypeSpelling {
    const specifiersEnd = this.specifiersEnd(start, end, -1);
    return {
      from: start,
      to: specifiersEnd,
      declarator: { from: specifiersEnd, to: end, name: -1 },
    };
  }

  /**
   * True for the type `spelling` spells proven no array: one its declarator
   * makes a pointer, a reference, a pointer to a member or a function of,
   * as `*Pointer` and `(*Notify)(int)` do, whatever type its specifiers
   * spell; or, where the declarator is the name alone, the type its
   * specifiers spell, where that is proven no array, each name in it as
   * `namesNoArray` says
   */
  declaresTypeProvenNoArray(
    spelling: ICompilationTypeSpelling,
    namesNoArray: TNamesNoArray,
  ): boolean {
    return (
      this.declaratorMakesNoArray(spelling.declarator) ??
      this.spellsTypeProvenNoArray(spelling.from, spelling.to, namesNoArray)
    );
  }

  /**
   * Whether `declarator` makes the type its specifiers spell into one
   * proven no array: true where it makes a pointer, a reference, a pointer
   * to a member or a function of it; false where it makes an array, or has
   * what is not read here; null where it is the name alone, which leaves
   * the specifiers' type. The group closest around the name decides first,
   * as `(*Row)[4]` makes a pointer, and `*Pointers[4]` an array.
   */
  private declaratorMakesNoArray({
    from,
    to,
    name,
  }: ICompilationTypeDeclarator): boolean | null {
    const { end, marked } = this.pastPointerMarks(from, to);
    let after: number;
    if (this.opensGroupAround(end, name)) {
      const close = this.tokens.closing(end);
      const grouped = this.declaratorMakesNoArray({
        from: end + 1,
        to: close,
        name,
      });
      if (grouped !== null) return grouped;
      after = close + 1;
    } else if (name < 0) {
      after = end; // the place a type-id's declarator leaves for a name
    } else if (end === name) {
      after = name + 1;
    } else {
      return false;
    }
    // A function's parameter list, or an array's bound
    const suffix = this.tokens.pastAttributes(after);
    if (suffix < to) return this.tokens.text(suffix) === "(";
    return marked || null;
  }

  /**
   * Where the declarator from `from`, before `to`, goes on past the marks
   * before its name or its group, with whether it has any: a pointer's, a
   * reference's or a block's, the qualifiers and attributes after one, and
   * the class a pointer to a member names, as `Board::` in `Board::*`. A
   * qualifier and a class's name come there only with a mark.
   */
  private pastPointerMarks(
    from: number,
    to: number,
  ): { end: number; marked: boolean } {
    const start = this.tokens.pastAttributes(from);
    let index = start;
    while (index < to) {
      const past = this.pastPointerMark(index);
      if (past === index) break;
      index = this.tokens.pastAttributes(past);
    }
    return { end: index, marked: index > start };
  }

  /**
   * Where the mark before a declarator's name at `index` ends: a pointer's,
   * a reference's or a block's, a qualifier after one, or the scopes the
   * class a pointer to a member names is in, as `Board::` in `Board::*`;
   * `index` where none is there
   */
  private pastPointerMark(index: number): number {
    const text = this.tokens.text(index);
    if (DECLARATOR_MARKS.has(text) || POINTER_QUALIFIERS.has(text)) {
      return index + 1;
    }
    return this.pastScopesNamed(index);
  }

  /**
   * Where what the scopes named from `index` qualify starts: past the global
   * scope's `::`, and each class's or namespace's name, with its template's
   * arguments, and the `::` after it, as `::Row<4>::` in
   * `::Row<4>::*member`; `index` where no scope is named there
   */
  private pastScopesNamed(index: number): number {
    let end = index;
    let name = this.tokens.text(index) === "::" ? index + 1 : index;
    while (this.canNameDeclarator(name)) {
      const after = this.tokens.pastName(name);
      if (this.tokens.text(after) !== "::") break;
      end = after + 1;
      name = end;
    }
    return end;
  }

  /**
   * True for the parentheses at `index` that group the declarator's name at
   * `name`, as `(*Notify)` does, which each `(` before the name does; or,
   * where `name` is -1, the place a type-id's declarator leaves for one, as
   * `(*)` and `(Board::*)` do: the marks or the bound a declarator starts
   * with follow their `(`, past the scopes a pointer to a member's class is
   * named in, as no function's parameters do
   */
  private opensGroupAround(index: number, name: number): boolean {
    if (this.tokens.text(index) !== "(") return false;
    if (name >= 0) return true;
    return this.startsDeclarator(this.pastScopesNamed(index + 1));
  }

  /**
   * Where the specifiers from `from` end, before `to`: at the declarator's
   * name at `name`, or at what a declarator starts with, a pointer to a
   * member's at the scopes its class is named in, as `Board::` in
   * `int Board::*member`
   */
  private specifiersEnd(from: number, to: number, name: number): number {
    let index = from;
    while (
      index < to &&
      index !== name &&
      !this.startsDeclarator(this.pastScopesNamed(index))
    ) {
      index = this.pastSpecifier(index);
    }
    return index;
  }

  /** True for what a declarator may start with after the specifiers: a mark, a group's `(`, or a bound's `[`, which no attribute's second `[` follows */
  private startsDeclarator(index: number): boolean {
    const text = this.tokens.text(index);
    if (text === "[") return this.tokens.text(index + 1) !== "[";
    return text === "(" || DECLARATOR_MARKS.has(text);
  }

  /**
   * Where the specifier at `index` ends: past its attributes, a type's
   * operand, a template's arguments, or a class's or an enumeration's body
   */
  private pastSpecifier(index: number): number {
    const pastAttributes = this.tokens.pastAttributes(index);
    if (pastAttributes > index) return pastAttributes;
    if (TYPE_OPERATORS.has(this.tokens.text(index))) {
      return this.pastOperand(index);
    }
    return this.pastGroupOrToken(index);
  }

  /**
   * Where the first declarator of the declaration from `start` to `end` may
   * start: past the name that spells its type, which the declarators share,
   * as `Base` does in `typedef Base (Alias);`, and past the words before it
   * that name nothing, the global scope's `::` and the scopes it is named
   * in. Where a keyword, an operand or a mark comes first instead, past
   * that token, which names no declarator either.
   */
  private pastTypeName(start: number, end: number): number {
    let index = start;
    while (index < end && this.namesNoType(index)) index++;
    return this.tokens.pastName(this.pastScopesNamed(index));
  }

  /** True for a word at `index` before a type's name that names no type: a specifier's or a qualifier's, a key's, or the global scope's `::` */
  private namesNoType(index: number): boolean {
    const text = this.tokens.text(index);
    return NAMING_NOTHING.has(text) || text === "::";
  }

  /** Each name from `from` to `end` a declarator not read here may declare, each given a type no declaration spells */
  private *namesUnreadDeclaratorsMayDeclare(
    from: number,
    end: number,
  ): Generator<ICompilationTypeName, void, undefined> {
    for (const index of this.placesBetween(from, end)) {
      if (this.canNameDeclarator(index)) yield { name: index, spelling: null };
    }
  }

  /** Where the `const` and `volatile` from `from` to `to` are, outside any group and template arguments */
  private qualifiersOutsideGroups(from: number, to: number): Set<number> {
    const qualifiers = new Set<number>();
    let index = from;
    while (index < to) {
      if (this.opensGroup(index)) {
        index = this.tokens.closing(index) + 1;
        continue;
      }
      if (QUALIFIERS.has(this.tokens.text(index))) qualifiers.add(index);
      index++;
    }
    return qualifiers;
  }

  /**
   * Where the names the template parameter list at `open` declares are:
   * each item's last name before its default argument, as `T` in
   * `class T = int`; an item whose last name is a keyword, as `class` is
   * alone, declares none, and nor does an unnamed pack such as `T...`,
   * which ends with its dots
   */
  templateParametersOf(open: number): number[] {
    const close = this.tokens.closing(open);
    const names: number[] = [];
    for (const [from, to] of this.itemsOf(open + 1, close)) {
      const last = this.defaultArgumentAt(from, to) - 1;
      if (last >= from && this.canNameDeclarator(last)) names.push(last);
    }
    return names;
  }

  /**
   * The declarator the word `operator` at `keyword` starts, an operator
   * function's: its parameter list follows the operator's symbol, as in
   * `operator==(...)`, the call operator's own `()`, or the type a
   * conversion function converts to, as in `operator bool()`. A comma
   * other than the comma operator's own ends the declarator, as one does
   * before another in `using Base::operator==, Base::operator();`.
   */
  operatorDeclaratorAt(keyword: number): ICompilationDeclarator {
    let index = keyword + 1;
    if (
      this.tokens.text(index) === "(" &&
      this.tokens.text(index + 1) === ")"
    ) {
      index += 2; // the call operator's symbol
    } else if (this.tokens.text(index) === ",") {
      index++; // the comma operator's symbol
    }
    while (index < this.tokens.length) {
      index = this.tokens.pastAttributes(index);
      const text = this.tokens.text(index);
      if (text === "," || CompilationWords.DECLARATION_BOUNDS.has(text)) break;
      if (text === "(") return { name: keyword, parameters: index };
      index = TYPE_OPERATORS.has(text)
        ? this.pastOperand(index)
        : this.tokens.pastName(index);
    }
    return { name: keyword, parameters: -1 };
  }

  /**
   * Where the parameter list after the declarator's name at `name` opens,
   * past the parentheses around nothing but the name and its attributes,
   * as in `(Board::run)(...)`, and past the attributes before the list, as
   * in `name [[deprecated]] (...)`; -1 where none follows
   */
  parameterListAfter(name: number): number {
    const open = this.tokens.pastAttributes(this.pastParenthesesAround(name));
    return this.tokens.text(open) === "(" ? open : -1;
  }

  /**
   * Where the parentheses around nothing but the name at `name`, the
   * scopes it is named in and its attributes end, as `(run)`,
   * `((Board::run))` and `(__attribute__((cold)) run [[gnu::hot]])` do:
   * past the last of them, or past the name where none are
   */
  pastParenthesesAround(name: number): number {
    return this.parenthesesAround(name).after;
  }

  /**
   * Where the token before the declarator whose name is at `name` is:
   * before the scopes it is named in, the parentheses around nothing but
   * it, and the attributes before them, as `void` is in
   * `void (setup)(int pin)` and in `void __attribute__((cold)) setup(int pin)`
   */
  beforeDeclarator(name: number): number {
    const { first } = this.parenthesesAround(name);
    return this.tokens.attributesStartBefore(first) - 1;
  }

  /**
   * The parentheses around nothing but the name at `name`, the scopes it is
   * named in and its attributes: `first`, where the outermost of them opens,
   * or where the name starts with its scopes where none are, and `after`,
   * past where it closes, or past the name
   */
  private parenthesesAround(name: number): { first: number; after: number } {
    let first = this.scopedNameStart(name);
    let after = name + 1;
    for (;;) {
      const open = this.tokens.attributesStartBefore(first) - 1;
      const close = this.tokens.pastAttributes(after);
      if (this.tokens.text(open) !== "(" || this.tokens.text(close) !== ")") {
        return { first, after };
      }
      first = open;
      after = close + 1;
    }
  }

  /**
   * Where the name at `name` starts with the scopes it is named in, as
   * `Board::run`, `Row<4>::run` and `::run` do
   */
  private scopedNameStart(name: number): number {
    let start = name;
    while (this.tokens.text(start - 1) === "::") {
      const before = start - 2;
      const scope =
        this.tokens.text(before) === ">"
          ? this.tokens.opening(before) - 1
          : before;
      if (!this.canNameDeclarator(scope)) return start - 1; // the global scope's `::`
      start = scope;
    }
    return start;
  }

  /**
   * True for a function's declarator, no pointer's to one: its parameter
   * list follows its name, or the symbol of the operator it names
   */
  namesFunction(declarator: ICompilationDeclarator): boolean {
    if (declarator.parameters < 0) return false;
    return (
      declarator.parameters === this.parameterListAfter(declarator.name) ||
      this.tokens.text(declarator.name) === "operator"
    );
  }

  /**
   * Where the names the enumeration's body at `open` declares are: each
   * item's first, a name in all but the empty item a trailing comma or an
   * empty body leaves, whose first is the body's `}`
   */
  enumeratorsOf(open: number): number[] {
    const close = this.tokens.closing(open);
    return [...this.itemsOf(open + 1, close)]
      .map(([from]) => from)
      .filter((first) => this.tokens.isName(first));
  }

  /**
   * Where the body of the function whose parameter list opens at `open`
   * opens: past the list, what may qualify the function, its return type
   * after `->`, a `try`, and a constructor's member initializers; -1 where
   * no body follows
   */
  bodyAfter(open: number): number {
    let index = this.tokens.closing(open) + 1;
    while (index < this.tokens.length) {
      const text = this.tokens.text(index);
      if (text === "{") return index;
      if (text === ":") return this.bodyAfterInitializers(index + 1);
      if (NO_BODY.has(text)) return -1;
      index = this.pastGroupOrToken(index);
    }
    return -1;
  }

  /**
   * Where a function's definition from the body at `open` ends: past the
   * body, and past each handler a function-try-block has after it
   */
  definitionEnd(open: number): number {
    let end = this.tokens.closing(open) + 1;
    while (this.tokens.text(end) === "catch") {
      const handler = this.tokens.closing(end + 1) + 1;
      end = this.tokens.closing(handler) + 1;
    }
    return end;
  }

  /**
   * Each item from `start` to `end` that commas separate at the top level,
   * as found: outside any group, and outside template arguments. In an
   * initializer a `<` that no `>` closes before `end` compares. The comma
   * operator's name, `operator,`, separates nothing.
   */
  private *itemsOf(
    start: number,
    end: number,
  ): Generator<[number, number], void, undefined> {
    let from = start;
    let initialized = false;
    // The `<` that a `>` closes before `end`, read once an initializer has one
    let anglesClosed: ReadonlySet<number> | null = null;
    let index = start;
    while (index < end) {
      const text = this.tokens.text(index);
      let compares = false;
      if (initialized && text === "<") {
        anglesClosed ??= this.tokens.anglesClosedBetween(index, end);
        compares = !anglesClosed.has(index);
      }
      if (this.opensGroup(index) && !compares) {
        index = this.tokens.closing(index) + 1;
        continue;
      }
      if (text === "=") initialized = true;
      else if (text === "," && this.tokens.text(index - 1) !== "operator") {
        yield [from, index];
        from = index + 1;
        initialized = false;
      }
      index++;
    }
    yield [from, end];
  }

  /** Each item the parameter list at `open` lists, with the declarator it proves, or null */
  private *parametersIn(
    open: number,
  ): Generator<ICompilationParameter, void, undefined> {
    const close = this.tokens.closing(open);
    for (const [from, to] of this.itemsOf(open + 1, close)) {
      const declarator = this.declaratorOf(from, to, false, null, false);
      yield { from, to, declarator };
    }
  }

  /** Where the default argument in the item from `start` to `end` starts, at its `=`; `end` for none */
  private defaultArgumentAt(start: number, end: number): number {
    let index = start;
    while (index < end && this.tokens.text(index) !== "=") {
      index = this.pastGroupOrToken(index);
    }
    return Math.min(index, end);
  }

  /**
   * The declarator in the item from `start` to `end`, or null for none it
   * proves. `typed` when a type comes before the item, as it does before a
   * declarator after a comma; a function named `ownClass` is a constructor.
   * `readsUnmarkedGroups` where parentheses with no mark in them may group
   * the declarator's name, as `(setup)` does in `void (setup)(void)`: the
   * caller proves a function's parameter list follows them.
   */
  private declaratorOf(
    start: number,
    end: number,
    typed: boolean,
    ownClass: string | null,
    readsUnmarkedGroups: boolean,
  ): ICompilationDeclarator | null {
    let typeSeen = typed;
    let index = start;
    while (index < end) {
      const text = this.tokens.text(index);
      if (text === "(") {
        return this.groupedDeclarator(index, end, readsUnmarkedGroups);
      }
      if (!this.tokens.isName(index)) {
        if (text === "." && this.tokens.text(index + 1) === ".") {
          index = this.tokens.pastEllipsis(index);
          continue;
        }
        if (!BEFORE_A_DECLARATOR.has(text)) return null;
        typeSeen ||= text === "{"; // a class's or an enumeration's body
        index = this.pastGroupOrToken(index);
        continue;
      }
      if (text === "operator") return this.operatorDeclaratorAt(index);
      if (CompilationWords.STATIC_ASSERTIONS.has(text)) return null;
      if (text === "requires") {
        index = this.pastRequiresClause(index);
        continue;
      }
      if (
        CompilationWords.NOT_DECLARING.has(text) ||
        TYPE_OPERATORS.has(text) ||
        CONDITIONAL_SPECIFIERS.has(text)
      ) {
        typeSeen ||= TYPE_OPERATORS.has(text);
        index = this.pastOperand(index);
        continue;
      }
      if (
        this.tokens.text(index + 1) === "::" &&
        this.canNameDeclarator(index)
      ) {
        index += 2; // a qualifier; after a keyword, `::` is the global scope's
        continue;
      }
      const declares = typeSeen || this.namesConstructor(index, ownClass);
      if (declares && this.isDeclaratorName(index, end)) {
        return { name: index, parameters: this.parameterListAfter(index) };
      }
      typeSeen ||= !NAMING_NOTHING.has(text);
      index = this.tokens.pastName(index);
    }
    return null;
  }

  /**
   * `(*name)` and the like: the declarator the parentheses at `open` group,
   * with the parameter list after them, as a pointer to a function has;
   * where `readsUnmarkedGroups`, also `(setup)`, `(Board::run)` and the like,
   * with no mark; null for parentheses that group no declarator, and for
   * those before `end` that what may follow a declarator does not follow,
   * as `.` follows `(pin)` in `blink(pin).on()`
   */
  private groupedDeclarator(
    open: number,
    end: number,
    readsUnmarkedGroups: boolean,
  ): ICompilationDeclarator | null {
    if (!readsUnmarkedGroups && !this.groupsDeclarator(open)) return null;
    const close = this.tokens.closing(open);
    if (!this.mayEndDeclarator(close + 1, end)) return null;
    const inner = this.declaratorOf(
      open + 1,
      close,
      true,
      null,
      readsUnmarkedGroups,
    );
    if (inner === null || inner.parameters >= 0) return inner;
    const after = close + 1;
    return {
      name: inner.name,
      parameters: this.tokens.text(after) === "(" ? after : -1,
    };
  }

  /** True for a function's name its own class gives it: a constructor's, a destructor's */
  private namesConstructor(index: number, ownClass: string | null): boolean {
    if (this.parameterListAfter(index) < 0) return false;
    const name = this.tokens.text(index);
    const before = this.tokens.text(index - 1);
    if (before === "~" || name === ownClass) return true;
    // `Class::Class`, a constructor defined outside its class
    return before === "::" && this.tokens.text(index - 2) === name;
  }

  /** True for a name at `index` that may be a declarator's: no keyword, and before what may follow one */
  private isDeclaratorName(index: number, end: number): boolean {
    return (
      this.canNameDeclarator(index) && this.mayEndDeclarator(index + 1, end)
    );
  }

  /** True where a declarator may end before `after`: at `end`, or before what may follow one */
  private mayEndDeclarator(after: number, end: number): boolean {
    return after >= end || AFTER_A_DECLARATOR.has(this.tokens.text(after));
  }

  /** True for a name at `index` that no keyword spells: no specifier's, qualifier's, or type's */
  private canNameDeclarator(index: number): boolean {
    const word = this.tokens.text(index);
    return (
      this.tokens.isName(index) &&
      !NAMING_NOTHING.has(word) &&
      !CompilationWords.TYPE_ONLY.has(word)
    );
  }

  /**
   * Where the declaration goes on past the requires-clause whose `requires`
   * is at `index`, which declares nothing: past each primary expression of
   * its constraint, which `&&` and `||` join, as in
   * `requires Small<T> && (sizeof(T) > 1)`
   */
  private pastRequiresClause(index: number): number {
    let end = this.pastConstraintPrimary(index + 1);
    for (;;) {
      if (this.tokens.text(end) === "&&") {
        end = this.pastConstraintPrimary(end + 1);
      } else if (this.tokens.spellsOr(end)) {
        end = this.pastConstraintPrimary(end + 2);
      } else {
        return end;
      }
    }
  }

  /**
   * Where the primary expression of a constraint from `start` ends: past
   * its parentheses; past a requires-expression's parameters and body; or
   * past a name with the scopes it is named in and its template's
   * arguments, as `std::integral<T>` has them
   */
  private pastConstraintPrimary(start: number): number {
    const text = this.tokens.text(start);
    if (text === "(") return this.tokens.closing(start) + 1;
    if (text === "requires") {
      const body = this.pastOperand(start);
      return this.tokens.closing(body) + 1;
    }
    return this.tokens.pastName(this.pastScopesNamed(start));
  }

  /** Where the token after the word at `index` is, past the parenthesized operand it has if any */
  private pastOperand(index: number): number {
    const operand = index + 1;
    return this.tokens.text(operand) === "("
      ? this.tokens.closing(operand) + 1
      : operand;
  }

  /**
   * True for the parentheses at `open` that group a declarator: a mark
   * follows them, past the scopes a pointer to a member's class is named
   * in, as in `(*name)` and `(Class::*name)`
   */
  private groupsDeclarator(open: number): boolean {
    const mark = this.pastScopesNamed(open + 1);
    return DECLARATOR_MARKS.has(this.tokens.text(mark));
  }

  /**
   * Where the token past the one at `index` is: past the group it opens in
   * a declaration, a bracket's or a template's arguments
   */
  private pastGroupOrToken(index: number): number {
    return this.opensGroup(index) ? this.tokens.closing(index) + 1 : index + 1;
  }

  /** True for what opens a group in a declaration: a bracket, or a template's arguments */
  private opensGroup(index: number): boolean {
    return (
      this.tokens.opensBracket(index) ||
      this.tokens.opensTemplateArguments(index)
    );
  }

  /**
   * Where the body after a constructor's member initializers, from `start`,
   * opens: each initializer a name, maybe qualified or a template's, and its
   * arguments in parentheses or braces; -1 where no body follows them
   */
  private bodyAfterInitializers(start: number): number {
    let index = start;
    for (;;) {
      while (this.tokens.isName(index) || this.tokens.text(index) === "::") {
        index = this.tokens.pastName(index);
      }
      const opener = this.tokens.text(index);
      if (opener !== "(" && opener !== "{") return -1;
      // Past the arguments, and the `...` that expands a pack's
      index = this.tokens.pastEllipsis(this.tokens.closing(index) + 1);
      const after = this.tokens.text(index);
      if (after === "{") return index;
      if (after !== ",") return -1;
      index++;
    }
  }
}

export default CompilationDeclarators;
