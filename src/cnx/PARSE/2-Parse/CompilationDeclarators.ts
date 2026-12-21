import type CompilationTokens from "./CompilationTokens";
import CompilationWords from "./CompilationWords";
import type ICompilationDeclarator from "./types/ICompilationDeclarator";

/**
 * Words that name nothing of a declaration's own: a qualifier's, a
 * specifier's, the word a tag follows, a word an operand follows
 */
const NAMING_NOTHING = new Set([
  "const",
  "volatile",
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
const DECLARATOR_MARKS = new Set(["*", "&", "&&", "^"]);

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
    const close = this.tokens.closing(open);
    for (const [from, to] of this.itemsOf(open + 1, close)) {
      const declarator = this.declaratorOf(from, to, false, null);
      if (declarator !== null) names.push(declarator.name);
    }
    return names;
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
   * as found: outside any group, and outside a type's template arguments.
   * In an initializer `<` compares.
   */
  private *itemsOf(
    start: number,
    end: number,
  ): Generator<[number, number], void, undefined> {
    let from = start;
    let initialized = false;
    let index = start;
    while (index < end) {
      const text = this.tokens.text(index);
      if (this.opensGroup(index) && !(initialized && text === "<")) {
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
      if (text === "operator") return null;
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
        const parameters = this.tokens.text(index + 1) === "(" ? index + 1 : -1;
        return { name: index, parameters };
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
    if (this.tokens.text(index + 1) !== "(") return false;
    const name = this.tokens.text(index);
    const before = this.tokens.text(index - 1);
    if (before === "~" || name === ownClass) return true;
    // `Class::Class`, a constructor defined outside its class
    return before === "::" && this.tokens.text(index - 2) === name;
  }

  /** True for a name at `index` that may be a declarator's: no keyword, and before what may follow one */
  private isDeclaratorName(index: number, end: number): boolean {
    const word = this.tokens.text(index);
    if (NAMING_NOTHING.has(word) || CompilationWords.TYPE_ONLY.has(word)) {
      return false;
    }
    return (
      index + 1 >= end || AFTER_A_DECLARATOR.has(this.tokens.text(index + 1))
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
