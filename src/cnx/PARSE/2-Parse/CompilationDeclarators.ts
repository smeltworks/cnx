import type CompilationTokens from "./CompilationTokens";
import CompilationWords from "./CompilationWords";
import type ICompilationDeclarator from "./types/ICompilationDeclarator";
import type ICompilationParameter from "./types/ICompilationParameter";

/** A parameter's own `const` and `volatile`, which C++ leaves out of its function's type where they are top-level */
const QUALIFIERS = new Set(["const", "volatile"]);

/**
 * Words that name nothing of a declaration's own: a qualifier's, a
 * specifier's, the word a tag follows, a word an operand follows
 */
const NAMING_NOTHING = new Set([
  ...QUALIFIERS,
  "restrict",
  "__restrict",
  "__restrict__",
  "__volatile__",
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
  "__underlying_type",
]);

/** Marks of a pointer, a reference, a block: what makes the parentheses around them a declarator's */
const DECLARATOR_MARKS = new Set([...CompilationWords.POINTER_MARKS, "^"]);

/**
 * Marks a declaration may have before a declarator's name: those of a
 * pointer and the like, a qualifier's `::`, a destructor's `~`, the dots of
 * a pack's `...`, an attribute's brackets, a type's body
 */
const BEFORE_A_DECLARATOR = new Set([
  ...DECLARATOR_MARKS,
  "::",
  "~",
  ".",
  "[",
  "{",
]);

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
   * The declarators of the declaration from `start` to `end`: the first
   * after the type the declaration begins with, each later one after a comma
   * at the top level. A function named `ownClass` there is its constructor.
   */
  declaratorsOf(
    start: number,
    end: number,
    ownClass: string | null,
  ): ICompilationDeclarator[] {
    const declarators: ICompilationDeclarator[] = [];
    let typed = false;
    for (const [from, to] of this.itemsOf(start, end)) {
      const declarator = this.declaratorOf(from, to, typed, ownClass);
      if (declarator === null) break;
      declarators.push(declarator);
      typed = true;
    }
    return declarators;
  }

  /**
   * The first declarator of the declaration from `start` to `end`, or null
   * for none it proves; the rest of the declaration is not read
   */
  firstDeclaratorOf(
    start: number,
    end: number,
    ownClass: string | null,
  ): ICompilationDeclarator | null {
    const [[from, to]] = this.itemsOf(start, end);
    return this.declaratorOf(from, to, false, ownClass);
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
  parameterTypesOf(
    open: number,
    namesNoArray: (name: string) => boolean,
  ): string {
    const types = [...this.parametersIn(open)].map((parameter) =>
      this.parameterTypeOf(parameter, namesNoArray),
    );
    const spelled = types.join(", ");
    return spelled === "void" ? "" : spelled;
  }

  /** The type `parameter` declares, spelled as `parameterTypesOf` spells each */
  private parameterTypeOf(
    { from, to, declarator }: ICompilationParameter,
    namesNoArray: (name: string) => boolean,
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
    namesNoArray: (name: string) => boolean,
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
   * `namesNoArray` is true for, past the names that qualify it, as
   * `vendor::count_t` has. A template's arguments or a type's operand may
   * give an array, as `decltype(pins)` may, and prove none.
   */
  spellsTypeProvenNoArray(
    from: number,
    to: number,
    namesNoArray: (name: string) => boolean,
  ): boolean {
    let keyed = false;
    let typeName = "";
    let index = this.tokens.pastAttributes(from);
    while (index < to) {
      const text = this.tokens.text(index);
      if (text === "{") {
        // The body of the class or the enumeration a key before it names
        index = this.tokens.closing(index);
      } else if (CompilationWords.TYPE_KEYS.has(text)) {
        keyed = true;
      } else if (this.tokens.isName(index)) {
        if (!QUALIFIERS.has(text)) typeName = text;
      } else if (text !== "::") {
        return false;
      }
      index = this.tokens.pastAttributes(index + 1);
    }
    return (
      keyed ||
      CompilationWords.FUNDAMENTAL_TYPES.has(typeName) ||
      namesNoArray(typeName)
    );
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
   * past the attributes between them, as in `name [[deprecated]] (...)`;
   * -1 where none follows
   */
  parameterListAfter(name: number): number {
    const open = this.tokens.pastAttributes(name + 1);
    return this.tokens.text(open) === "(" ? open : -1;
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

  /** Where the names the enumeration's body at `open` declares are: each item's first */
  enumeratorsOf(open: number): number[] {
    const close = this.tokens.closing(open);
    return [...this.itemsOf(open + 1, close)]
      .map(([from]) => from)
      .filter((first) => first < close && this.tokens.isName(first));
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
      index = this.opensGroup(index)
        ? this.tokens.closing(index) + 1
        : index + 1;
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
   * initializer a `<` that no `>` closes before `end` compares.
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
      else if (text === ",") {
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
      yield { from, to, declarator: this.declaratorOf(from, to, false, null) };
    }
  }

  /** Where the default argument in the item from `start` to `end` starts, at its `=`; `end` for none */
  private defaultArgumentAt(start: number, end: number): number {
    let index = start;
    while (index < end && this.tokens.text(index) !== "=") {
      index = this.opensGroup(index)
        ? this.tokens.closing(index) + 1
        : index + 1;
    }
    return Math.min(index, end);
  }

  /**
   * The declarator in the item from `start` to `end`, or null for none it
   * proves. `typed` when a type comes before the item, as it does before a
   * declarator after a comma; a function named `ownClass` is a constructor.
   */
  private declaratorOf(
    start: number,
    end: number,
    typed: boolean,
    ownClass: string | null,
  ): ICompilationDeclarator | null {
    let typeSeen = typed;
    let index = start;
    while (index < end) {
      const text = this.tokens.text(index);
      if (text === "(") return this.groupedDeclarator(index);
      if (!this.tokens.isName(index)) {
        if (!BEFORE_A_DECLARATOR.has(text)) return null;
        typeSeen ||= text === "{"; // a class's or an enumeration's body
        index = this.opensGroup(index)
          ? this.tokens.closing(index) + 1
          : index + 1;
        continue;
      }
      if (text === "operator") return this.operatorDeclaratorAt(index);
      if (
        CompilationWords.NOT_DECLARING.has(text) ||
        TYPE_OPERATORS.has(text)
      ) {
        typeSeen ||= TYPE_OPERATORS.has(text);
        index = this.pastOperand(index);
        continue;
      }
      if (this.tokens.text(index + 1) === "::") {
        index += 2; // a qualifier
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
   * with the parameter list after them, as a pointer to a function has; null
   * for parentheses that group no declarator
   */
  private groupedDeclarator(open: number): ICompilationDeclarator | null {
    let first = open + 1;
    while (this.tokens.isName(first) && this.tokens.text(first + 1) === "::") {
      first += 2; // a pointer to a member: `(Class::*name)`
    }
    if (!DECLARATOR_MARKS.has(this.tokens.text(first))) return null;
    const close = this.tokens.closing(open);
    const inner = this.declaratorOf(open + 1, close, true, null);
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
    if (!this.canNameDeclarator(index)) return false;
    return (
      index + 1 >= end || AFTER_A_DECLARATOR.has(this.tokens.text(index + 1))
    );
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

  /** Where the token after the word at `index` is, past the parenthesized operand it has if any */
  private pastOperand(index: number): number {
    const operand = index + 1;
    return this.tokens.text(operand) === "("
      ? this.tokens.closing(operand) + 1
      : operand;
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
      index = this.tokens.closing(index) + 1;
      while (this.tokens.text(index) === ".") index++; // a pack's `...`
      const after = this.tokens.text(index);
      if (after === "{") return index;
      if (after !== ",") return -1;
      index++;
    }
  }
}

export default CompilationDeclarators;
