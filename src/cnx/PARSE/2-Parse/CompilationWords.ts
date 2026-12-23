/**
 * ADR-015: the words of C and C++ that the framework reader tells a
 * declaration from an expression by. Each set is kept here once, for every
 * part of the reader that asks it.
 */
class CompilationWords {
  /**
   * Words a value follows: after one of them a name, or a pointer's or a
   * reference's mark, is an operand of an expression, and no declaration
   * starts there
   */
  static readonly BEFORE_A_VALUE: ReadonlySet<string> = new Set([
    "return",
    "case",
    "throw",
    "sizeof",
    "alignof",
    "_Alignof",
    "__alignof__",
    "__alignof",
    "delete",
    "co_await",
    "co_yield",
    "co_return",
    "__real__",
    "__imag__",
  ]);

  /**
   * Words a name follows only as an operand: a name after one of them is in
   * an expression, so two names in a row declare something only where the
   * first is none of these
   */
  static readonly BEFORE_AN_OPERAND: ReadonlySet<string> = new Set([
    ...CompilationWords.BEFORE_A_VALUE,
    "else",
    "do",
    "new",
    "typename",
    "template",
    "operator",
    "__extension__",
  ]);

  /** Marks of a reference before a declarator's name, which C++ has and C does not */
  static readonly REFERENCE_MARKS: ReadonlySet<string> = new Set(["&", "&&"]);

  /** Marks of a pointer or a reference before a declarator's name */
  static readonly POINTER_MARKS: ReadonlySet<string> = new Set([
    "*",
    ...CompilationWords.REFERENCE_MARKS,
  ]);

  /**
   * Words whose parenthesized operand gives a type, as `decltype(level)`
   * does; one may also stand alone, as `_Atomic` does before a type
   */
  static readonly TYPE_OPERATORS: ReadonlySet<string> = new Set([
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

  /** Words that spell a fundamental type, as `unsigned int` does: none is an array */
  static readonly FUNDAMENTAL_TYPES: ReadonlySet<string> = new Set([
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
  ]);

  /** Words and marks that name or qualify a type, and are no value */
  static readonly TYPE_ONLY: ReadonlySet<string> = new Set([
    ...CompilationWords.FUNDAMENTAL_TYPES,
    "auto",
    "const",
    "volatile",
    ...CompilationWords.POINTER_MARKS,
  ]);

  /** The words a class's body may follow: in C++ a structure and a union are classes */
  static readonly CLASS_KEYS: ReadonlySet<string> = new Set([
    "class",
    "struct",
    "union",
  ]);

  /** A parameter's own `const` and `volatile`, which C++ leaves out of its function's type where they are top-level */
  static readonly QUALIFIERS: ReadonlySet<string> = new Set([
    "const",
    "volatile",
  ]);

  /** The qualifiers a pointer's mark may have after it: `const`, `volatile`, and their other words */
  static readonly POINTER_QUALIFIERS: ReadonlySet<string> = new Set([
    ...CompilationWords.QUALIFIERS,
    "restrict",
    "__restrict",
    "__restrict__",
    "__volatile__",
  ]);

  /**
   * Words that name nothing of a declaration's own: a qualifier's, a
   * specifier's, the word a tag follows, a word an operand follows
   */
  static readonly NAMING_NOTHING: ReadonlySet<string> = new Set([
    ...CompilationWords.POINTER_QUALIFIERS,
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

  /**
   * Words that start a type's definition where a body may give one, and
   * name a class or an enumeration, which is never an array
   */
  static readonly TYPE_KEYS: ReadonlySet<string> = new Set([
    ...CompilationWords.CLASS_KEYS,
    "enum",
  ]);

  /** Words of an attribute, whose parenthesized operand says how to compile */
  static readonly ATTRIBUTES: ReadonlySet<string> = new Set([
    "__attribute__",
    "__attribute",
    "__declspec",
  ]);

  /** Words of an alignment, whose parenthesized operand is never evaluated */
  static readonly ALIGNMENTS: ReadonlySet<string> = new Set([
    "alignas",
    "_Alignas",
  ]);

  /** Words of inline assembly, or of an assembler label after a declarator */
  static readonly ASSEMBLY: ReadonlySet<string> = new Set([
    "asm",
    "__asm__",
    "__asm",
  ]);

  /** Words of a static assertion, which declares nothing and evaluates its operand only as the build compiles */
  static readonly STATIC_ASSERTIONS: ReadonlySet<string> = new Set([
    "static_assert",
    "_Static_assert",
  ]);

  /**
   * Words whose parenthesized operand is no part of a declarator: an
   * attribute's, an alignment's, an assembler label's
   */
  static readonly NOT_DECLARING: ReadonlySet<string> = new Set([
    ...CompilationWords.ATTRIBUTES,
    ...CompilationWords.ALIGNMENTS,
    ...CompilationWords.ASSEMBLY,
  ]);

  /** Marks that end a declaration or a statement, or open or close a block: no declaration goes on past one */
  /**
   * Words C++ keeps as its own and C does not, of those a check here reads:
   * C leaves each to names, as `typedef struct Batch new;` names a type
   * `new`, so no check for the keyword C++ spells so reads a C file's name
   */
  static readonly CPP_ONLY_WORDS: ReadonlySet<string> = new Set([
    "catch",
    "class",
    "co_await",
    "co_return",
    "co_yield",
    "consteval",
    "constinit",
    "decltype",
    "delete",
    "explicit",
    "friend",
    "mutable",
    "new",
    "noexcept",
    "operator",
    "requires",
    "template",
    "throw",
    "try",
    "typeid",
    "typename",
    "using",
    "virtual",
  ]);

  static readonly DECLARATION_BOUNDS: ReadonlySet<string> = new Set([
    ";",
    "{",
    "}",
  ]);
}

export default CompilationWords;
