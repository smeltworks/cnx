import { describe, expect, it } from "vitest";

import CompilationTokens from "../CompilationTokens";
import placeOf from "./placeOf";

/** The texts of `content`'s tokens, read as C, or as C++ where `inC` is false */
function texts(content: string, inC = true): string[] {
  return [...CompilationTokens.of(content, "main.c", inC)].map(
    (token) => token.text,
  );
}

/** Each of `content`'s tokens, read as C, as its text and whether it is a name */
function names(content: string): [string, boolean][] {
  return [...CompilationTokens.of(content, "main.c", true)].map((token) => [
    token.text,
    token.name,
  ]);
}

describe("CompilationTokens.of", () => {
  it.each([
    [
      "a raw string, whatever it holds",
      'R"x(a ) " b)x" setup',
      ['R"x(a ) " b)x"', "setup"],
    ],
    [
      "a prefixed string or character",
      "u8\"a\" L'b' U\"c\" u8'd'",
      ['u8"a"', "L'b'", 'U"c"', "u8'd'"],
    ],
    [
      "a number, its exponent's sign included",
      "1.5e+3f 0x1p-2",
      ["1.5e+3f", "0x1p-2"],
    ],
    [
      "`::`, `->` and `&&`",
      "a::b->c&&d",
      ["a", "::", "b", "->", "c", "&&", "d"],
    ],
  ])("reads %s as one token", (_what, content, expected) => {
    expect(texts(content)).toEqual(expected);
  });

  it("skips a comment a run kept, whatever it holds", () => {
    expect(texts("/* setup(); */ loop(); // stop();\nend")).toEqual([
      "loop",
      "(",
      ")",
      ";",
      "end",
    ]);
  });

  it("reads a comment's opener inside a string as the string's", () => {
    expect(texts('"a /* b" c')).toEqual(['"a /* b"', "c"]);
  });

  it.each([
    ['# 0 "main.c"\nint a;', true],
    ['\n# 1 "main.c" 1\nint a;', true],
    ["#define A 1\n", false],
    ["13.3.0\n", false],
    ["int a;\n", false],
  ])("reads %j as a run's output: %s", (content, expected) => {
    expect(CompilationTokens.isPreprocessed(content)).toBe(expected);
  });

  it("marks names, and nothing else", () => {
    expect(
      [
        ...CompilationTokens.of(
          'setup ( "loop" ) 3 L"x" u8\'y\' \\ ÉBoard',
          "main.c",
          true,
        ),
      ].map((token) => token.name),
    ).toEqual([true, false, false, false, false, false, false, false, true]);
  });

  it.each([
    ["GCC spells as a universal character name", String.raw`\U000000c9Board`],
    ["a short universal character name spells", String.raw`\u00C9Board`],
    [
      "C++23's universal character name in braces spells",
      String.raw`\u{c9}Board`,
    ],
    ["clang spells as the character itself", "ÉBoard"],
  ])(
    "reads a name whose first character %s as one name, that character read as itself",
    (_what, content) => {
      expect(names(content)).toEqual([["ÉBoard", true]]);
    },
  );

  it.each([
    ["past its start", String.raw`caf\U000000e9 ;`, ["café", true]],
    [
      "whose number is past 0xFFFF",
      String.raw`\U0001d400x ;`,
      ["\u{1d400}x", true],
    ],
    [
      "whose number is past 0xFFFF, as itself",
      "\u{1d400}x ;",
      ["\u{1d400}x", true],
    ],
    [
      "that C++23 names by its Unicode name, which no table here reads, as it is spelled",
      String.raw`\N{LATIN CAPITAL LETTER E WITH ACUTE}Board ;`,
      [String.raw`\N{LATIN CAPITAL LETTER E WITH ACUTE}Board`, true],
    ],
    [
      "whose number is Unicode's last character's",
      String.raw`last\U0010ffff ;`,
      ["last\u{10ffff}", true],
    ],
    [
      "whose number is past Unicode's last character, which names none, as it is spelled",
      String.raw`\UFFFFFFFFx ;`,
      [String.raw`\UFFFFFFFFx`, true],
    ],
  ])(
    "reads a name with a character outside the basic set %s whole",
    (_what, content, expected) => {
      expect(names(content)).toEqual([expected, [";", false]]);
    },
  );

  it("reads a backslash that starts no universal character name as a punctuator of its own", () => {
    expect(names(String.raw`a \ b`)).toEqual([
      ["a", true],
      ["\\", false],
      ["b", true],
    ]);
  });

  it("skips a space outside the basic set, as one between tokens", () => {
    expect(names("int\u00a0a\u2003;")).toEqual([
      ["int", true],
      ["a", true],
      [";", false],
    ]);
  });

  it("takes each token's file from the line marker before it", () => {
    const tokens = CompilationTokens.of(
      'int a;\n# 1 "inc/b.h" 1\nint b;\n#line 7 "main.c"\nint c;\n',
      "main.c",
      true,
    );

    expect(
      [...tokens]
        .filter((token) => token.name && token.text !== "int")
        .map((token) => `${token.text}@${token.file}`),
    ).toEqual(["a@main.c", "b@inc/b.h", "c@main.c"]);
  });

  it("skips a directive that is no line marker", () => {
    expect(texts('#pragma once\n  # ident "x"\nint a;')).toEqual([
      "int",
      "a",
      ";",
    ]);
  });
});

describe("CompilationTokens.of: alternative spellings", () => {
  it.each([
    ["C", true],
    ["C++", false],
  ])(
    "reads each digraph in %s as the punctuator it spells",
    (_language, inC) => {
      expect(texts("<% a <: 1 :> %>", inC)).toEqual([
        "{",
        "a",
        "[",
        "1",
        "]",
        "}",
      ]);
    },
  );

  it.each([
    ["`<::` before a name", "Pick<::Item>", ["Pick", "<", "::", "Item", ">"]],
    ["`<::>`", "a<::>", ["a", "[", "]"]],
    ["`<:::`", "a<:::b:>", ["a", "[", "::", "b", "]"]],
  ])("reads %s as C++11 does", (_what, content, expected) => {
    expect(texts(content, false)).toEqual(expected);
  });

  it.each([
    ["and", ["&&"]],
    ["and_eq", ["&", "="]],
    ["bitand", ["&"]],
    ["bitor", ["|"]],
    ["compl", ["~"]],
    ["not", ["!"]],
    ["not_eq", ["!", "="]],
    ["or", ["|", "|"]],
    ["or_eq", ["|", "="]],
    ["xor", ["^"]],
    ["xor_eq", ["^", "="]],
  ])("reads C++'s `%s` as the operator it spells", (word, expected) => {
    expect(texts(`a ${word} b`, false)).toEqual(["a", ...expected, "b"]);
  });

  it("reads an operator word in C as a name", () => {
    const tokens = CompilationTokens.of("a and b", "main.c", true);

    expect([...tokens].map((token) => [token.text, token.name])).toEqual([
      ["a", true],
      ["and", true],
      ["b", true],
    ]);
  });

  it("marks no operator a word spells in C++ as a name", () => {
    const tokens = CompilationTokens.of("not a", "main.cpp", false);

    expect(tokens.isName(0)).toBe(false);
    expect(tokens.isName(1)).toBe(true);
  });
});

describe("CompilationTokens: reading by place", () => {
  /** `content`'s tokens, read as C++ */
  function tokensOf(content: string): CompilationTokens {
    return CompilationTokens.of(content, "main.cpp", false);
  }

  /** Where the last `setup` in `tokens` is */
  function lastSetupIn(tokens: CompilationTokens): number {
    return [...tokens].map((token) => token.text).lastIndexOf("setup");
  }

  /**
   * Each row of `rows`, and the same row where the compilation also gives
   * the values' names `ready` and `scale` a type, as C's `struct ready`
   * does beside a variable `ready`: no declaration then shows that such a
   * name names no type, and the place it is in has to show it is a value
   */
  function alsoWhereTheValuesNameTypes(
    rows: [string, string][],
  ): [string, string][] {
    return rows.flatMap(([what, content]) => [
      [what, content],
      [
        `${what}, where the compilation also gives \`ready\` and \`scale\` a type`,
        `struct ready ; struct scale ; ${content}`,
      ],
    ]);
  }

  it("counts its tokens, and reads them in order", () => {
    const tokens = tokensOf("a + b");

    expect(tokens.length).toBe(3);
    expect([...tokens].map((token) => token.text)).toEqual(["a", "+", "b"]);
  });

  it("reads nothing past either end", () => {
    const tokens = tokensOf("a");

    expect([tokens.text(-1), tokens.text(1)]).toEqual(["", ""]);
    expect([tokens.isName(-1), tokens.isName(1)]).toEqual([false, false]);
  });

  it("gives each token's file", () => {
    const tokens = CompilationTokens.of('a\n# 1 "b.h" 1\nb', "main.cpp", false);

    expect([tokens.fileOf(0), tokens.fileOf(1)]).toEqual(["main.cpp", "b.h"]);
  });

  it.each([
    ["a parenthesis", "f ( a ( b ) ) c", 1, 6],
    ["a bracket", "a [ b [ 1 ] ] c", 1, 6],
    ["a brace", "{ { } } c", 0, 3],
    ["a template's arguments", "Pick < Box < int > , 3 > x", 1, 8],
    [
      "a template's arguments past a comparison in parentheses",
      "Rows < ( 1 < 2 ) > hum",
      1,
      7,
    ],
    [
      "a template's arguments past a `>` in parentheses",
      "Rows < ( 2 > 1 ) > hum",
      1,
      7,
    ],
    [
      "a template's arguments past a `>` in brackets",
      "Pick < table [ 2 > 1 ] > x",
      1,
      8,
    ],
    [
      "a template's arguments past a `>` in braces",
      "Pick < Wide { 2 > 1 } > x",
      1,
      8,
    ],
    [
      "nested template arguments past a `>` in parentheses",
      "Pick < Rows < ( 2 > 1 ) > > x",
      1,
      10,
    ],
  ])(
    "finds where %s closes, and where it opens",
    (_what, content, open, close) => {
      const tokens = tokensOf(content);

      expect(tokens.closing(open)).toBe(close);
      expect(tokens.opening(close)).toBe(open);
    },
  );

  it("closes a group that never closes at the last token, and opens one that never opens at the first", () => {
    expect(tokensOf("( ( b )").closing(0)).toBe(3);
    expect(tokensOf("a ( b ) )").opening(4)).toBe(0);
  });

  it("closes a template's arguments at the last token where a bracket from outside them closes first, and opens them at the first", () => {
    expect(tokensOf("( a < b ) > c d").closing(2)).toBe(7);
    expect(tokensOf("w x < ( a > b )").opening(5)).toBe(0);
  });

  it.each([
    ["a parenthesis's", "f ( a ( b ) ) c", 1, 7],
    ["a bracket's", "a [ 0 ] b", 1, 4],
    ["a brace's", "{ x ; } y", 0, 4],
  ])("steps past %s group", (_what, content, open, past) => {
    expect(tokensOf(content).pastGroupOrToken(open)).toBe(past);
  });

  it.each([
    ["a name", "a b", 0],
    ["a template's `<`, which opens no bracket", "Pick < int > x", 1],
    ["a bracket that closes a group", "( a ) b", 2],
  ])("steps past %s to the next token", (_what, content, at) => {
    expect(tokensOf(content).pastGroupOrToken(at)).toBe(at + 1);
  });

  it("closes what opens no group at the last token, and opens what closes none at the first", () => {
    const tokens = tokensOf("a b a b");

    expect(tokens.closing(0)).toBe(3);
    expect(tokens.opening(3)).toBe(0);
  });

  it("tells a bracket that opens a group from one that closes it", () => {
    const tokens = tokensOf("( [ { } ] ) < >");

    expect(
      [...tokens].map((_token, index) => tokens.opensBracket(index)),
    ).toEqual([true, true, true, false, false, false, false, false]);
    expect(
      [...tokens].map((_token, index) => tokens.closesBracket(index)),
    ).toEqual([false, false, false, true, true, true, false, false]);
  });

  it.each([
    ["brackets each closed innermost first", "f ( a [ { } ] )", true],
    ["no brackets", "a < b", true],
    ["a bracket another closes", "f ( a ]", false],
    ["a bracket that never closes", "f ( a", false],
    ["a closer nothing opened", "a )", false],
    ["brackets closed out of order", "( [ ) ]", false],
  ])("reads text with %s as balanced: %s", (_what, content, expected) => {
    expect(tokensOf(content).isBalanced()).toBe(expected);
  });

  it.each([
    ["after a name", "Pick < int >", 1, true],
    ["after an operator's name", "operator < ( a )", 1, false],
    ["after no name", "1 < 2", 1, false],
  ])(
    "reads a `<` %s as opening a template's arguments: %s",
    (_what, content, index, expected) => {
      expect(tokensOf(content).opensTemplateArguments(index)).toBe(expected);
    },
  );

  it.each([
    ["a name", "a b", 0, 1],
    ["a template's name, past its arguments", "Pick < int , 3 > x", 0, 6],
    ["an operator's name, whose `<` is its own", "operator < ( )", 0, 1],
  ])("finds what follows %s", (_what, content, index, expected) => {
    expect(tokensOf(content).pastName(index)).toBe(expected);
  });

  it.each([
    ["the `...` there, past each of its dots", "f ( args . . . )", 3, 6],
    ["no `...` there, the place itself", "f ( args )", 3, 3],
  ])("finds the token after %s", (_what, content, index, expected) => {
    expect(tokensOf(content).pastEllipsis(index)).toBe(expected);
  });

  it("reads two `|` as `||`, and one as no `||`", () => {
    const tokens = tokensOf("a || b | c");

    expect([1, 2, 4].map((index) => tokens.spellsOr(index))).toEqual([
      true,
      false,
      false,
    ]);
  });

  it.each([
    ["after `.`", "a . setup", 2, true],
    ["after `->`", "a -> setup", 2, true],
    ["after `.template`", "a . template setup", 3, true],
    ["after `::`", "a :: setup", 2, false],
    ["alone", "setup", 0, false],
  ])("reads a name %s as a member's: %s", (_what, content, index, expected) => {
    expect(tokensOf(content).namesMember(index)).toBe(expected);
  });

  it.each([
    ["after a qualifier", "a :: setup", 2, true],
    ["after `::` alone", ":: setup", 1, true],
    ["after `::template`", "a :: template setup", 3, true],
    ["after `.`", "a . setup", 2, false],
    ["alone", "setup", 0, false],
  ])("reads a name %s as qualified: %s", (_what, content, index, expected) => {
    expect(tokensOf(content).isQualified(index)).toBe(expected);
  });
  it.each([
    ["template arguments a `>` closes", "f < a , b > ( )", 8, [1]],
    ["none whose `>` is the end", "f < a , b > ( )", 5, []],
    ["none for a comparison", "a < b , c", 5, []],
    ["each of nested arguments", "f < g < a > , b >", 9, [1, 3]],
    ["the arguments after a comparison", "a < b , c = f < d >", 10, [7]],
    ["the arguments after a `>` no `<` opened", "a > b , c < d >", 8, [5]],
    [
      "the arguments around a comparison in parentheses",
      "f < ( a < b ) >",
      8,
      [1],
    ],
    ["none for a `>` in parentheses", "a < ( b > c ) , d", 9, []],
    [
      "none past a bracket from outside them that closes first",
      "( a < b ) > c",
      7,
      [],
    ],
  ])(
    "reads which `<` a `>` closes: %s, in %s",
    (_what, content, end, expected) => {
      const closed = tokensOf(content).anglesClosedBetween(0, end);
      expect([...closed].sort((a, b) => a - b)).toEqual(expected);
    },
  );

  it.each([
    ["a `>` follows it", "f < int > ( x )", 1, 7, true],
    [
      "a `>` follows it past a shift in the arguments",
      "f < 1 < < 2 > ( x )",
      1,
      10,
      true,
    ],
    [
      "a `>` follows it past a comparison in the arguments",
      "f < a < b > ( x )",
      1,
      9,
      true,
    ],
    ["no `>` follows it", "a < b", 1, 3, false],
    ["the `>` after it is at the end", "a < b > ( c )", 1, 3, false],
    [
      "the `>` after it is past its statement's `;`",
      "a < b ; c > ( d )",
      1,
      9,
      false,
    ],
    [
      "the `>` after it is past its group's close",
      "( a < b ) > ( c )",
      2,
      9,
      false,
    ],
    [
      "the `>` after it is in a group opened since",
      "a < ( b > ( c ) ) ;",
      1,
      10,
      false,
    ],
    ["it spells `<<`", "a < < b > ( c )", 1, 8, false],
    ["it spells `<=`", "a < = b > ( c )", 1, 8, false],
    [
      "the `>` after it only a name follows, which follows no operand",
      "a < b > c ;",
      1,
      6,
      false,
    ],
    ["the `>` after it only a number follows", "a < b > 0 ;", 1, 6, false],
    [
      "the `>` after it only a number its point starts follows",
      "a < b > .5 ;",
      1,
      6,
      false,
    ],
    ["the `>` after it only a string follows", 'a < b > "c" ;', 1, 6, false],
    ["the `>` after it only a character follows", "a < b > 'c' ;", 1, 6, false],
    [
      "the `>` after it only a name `$` starts follows",
      "a < b > $c ;",
      1,
      6,
      false,
    ],
    [
      "the `>` after it only a name a character outside the basic set starts follows",
      String.raw`a < b > \U000000c9c ;`,
      1,
      6,
      false,
    ],
    ["the `>` after it only a `~` follows", "a < b > ~ c ;", 1, 7, false],
    [
      "the `>` after it only a `!` that spells no `!=` follows",
      "a < b > ! c ;",
      1,
      7,
      false,
    ],
    ["each `>` after it only a name follows", "a < b > c > d ;", 1, 8, false],
    [
      "a `>` a parenthesis follows, past one only a name follows",
      "a < b > c > ( x ) ;",
      1,
      10,
      true,
    ],
    ["the `>` after it `!=` follows", "a < b > ! = c ;", 1, 8, true],
  ])(
    "reads whether a `<` may open a template's arguments where %s, in %s",
    (_what, content, open, end, expected) => {
      expect(tokensOf(content).mayOpenTemplateArguments(open, end)).toBe(
        expected,
      );
    },
  );

  /** Whether the compilation of `content` may give the first `name` in it a type */
  function mayNameType(content: string, name: string): boolean {
    const tokens = tokensOf(content);
    return tokens.mayNameType(placeOf(tokens, name));
  }

  it.each([
    ["a typedef declares", "typedef int Lamp;"],
    ["a typedef declares after another declarator", "typedef int Pin, Lamp;"],
    [
      "a typedef declares in parentheses, as a pointer to a function's",
      "typedef void (*Lamp)(int pin);",
    ],
    [
      "a typedef declares past the braces of the type it names",
      "typedef struct { int level; } Lamp;",
    ],
    ["a class's key gives", "class Lamp;"],
    [
      "a structure's key gives past an attribute",
      "struct __attribute__((packed)) Lamp { int level; };",
    ],
    ["a union's key gives", "union Lamp;"],
    ["an enumeration's key gives", "enum Lamp { on };"],
    ["a scoped enumeration's key gives", "enum class Lamp : int { on };"],
    ["an alias declares", "using Lamp = int;"],
    ["a concept declares", "template <class T> concept Lamp = true;"],
    [
      "a template's head gives a parameter a concept constrains",
      "template <std::integral Lamp> void run();",
    ],
    [
      "a template's head gives past a default whose template arguments hold a comma",
      "template <class T = Pins<1, 2>, std::integral Lamp> void run();",
    ],
  ])("reads a name %s as one that may name a type", (_what, content) => {
    expect(mayNameType(content, "Lamp")).toBe(true);
  });

  it.each([
    ["that starts with `__`", "__builtin_va_list"],
    ["with `__` past its start", "Vendor__Lamp"],
    ["that starts with `_` and a capital letter", "_Float16"],
  ])(
    "reads a name the implementation reserves, one %s, as one that may name a type",
    (_what, name) => {
      expect(mayNameType(name, name)).toBe(true);
    },
  );

  it("reads any name as one that may name a type where a module is imported, whose names the tokens do not have", () => {
    expect(mayNameType("import vendor; void blink(int pin);", "blink")).toBe(
      true,
    );
  });

  it("reads any name as one that may name a type where a name holds a character only its Unicode name names, whose other spellings no name here matches", () => {
    expect(
      mayNameType(
        String.raw`struct \N{LATIN CAPITAL LETTER E WITH ACUTE}Board; void blink(int pin);`,
        "blink",
      ),
    ).toBe(true);
  });

  it.each([
    ["GCC's universal character name", String.raw`struct \U000000c9Board;`],
    ["a short universal character name", String.raw`struct \u00c9Board;`],
    ["the character itself", "struct ÉBoard;"],
  ])(
    "reads a type's name a declaration spells with %s as the name each spelling of it spells",
    (_what, content) => {
      expect(
        mayNameType(
          `${content} ${String.raw`\U000000c9Board`} * setup();`,
          "ÉBoard",
        ),
      ).toBe(true);
    },
  );

  it.each([
    ["a function's", "void blink(int pin);"],
    [
      "a member's, in the braces of a type a typedef names",
      "typedef struct { int blink; } Board;",
    ],
    ["a declaration's past a typedef's `;`", "typedef int Lamp; int blink;"],
    [
      "a function's, where a string holds an escape, which holds no name",
      String.raw`char line[] = "a\n"; void blink(int pin);`,
    ],
    [
      "a declaration's past an explicit instantiation, whose `template` opens no head",
      "template struct Lamp<int>; void blink(int pin);",
    ],
  ])(
    "reads a name that is only %s as one that names no type",
    (_what, content) => {
      expect(mayNameType(content, "blink")).toBe(false);
    },
  );

  it("reads a name that starts with `_` and a small letter as one that names no type, since the implementation reserves none such", () => {
    expect(mayNameType("void _blink(int pin);", "_blink")).toBe(false);
  });

  /** Where the parentheses after the whole name the first `operator` in `tokens` starts are, or -1 */
  function operatorParameters(tokens: CompilationTokens): number {
    return tokens.operatorParametersAt(placeOf(tokens, "operator"));
  }

  it.each([
    ["an operator's symbol", "bool operator==(Board other);", 0],
    ["the call operator's own parentheses", "int operator()(int pin);", 1],
    [
      "the word, where no symbol, word or type follows it, as where C names a function by it",
      "int operator(int pin);",
      0,
    ],
    [
      "a conversion's type and its template's arguments",
      "operator Pick<sizeof(int), 3>();",
      1,
    ],
    [
      "a conversion's type, a pointer to a template's instance, past the template's arguments",
      "operator Pick<sizeof(int), 3> *();",
      1,
    ],
    ["a conversion's type decltype gives", "operator decltype(x)();", 1],
    ["an array's `new`", "void *operator new[](unsigned long size);", 0],
    ["an array's `delete`", "void operator delete[](void *pointer);", 0],
    ["the word `new`", "void *operator new(unsigned long size);", 0],
    [
      "the word `new` and an attribute, whose `[[` is no array's `[]`",
      "void *operator new [[nodiscard]] (unsigned long size);",
      0,
    ],
    ["a word, as `co_await`", "Awaiter operator co_await();", 0],
    ["a literal operator's suffix", 'long operator""_km(long double d);', 0],
    ["the comma operator's own symbol", "Board operator,(Board other);", 0],
    ["the subscript operator's own brackets", "Lamp &operator[](int pin);", 0],
    [
      "the call operator's own parentheses, which a space parts",
      "int operator ( ) (int pin);",
      1,
    ],
    [
      "a symbol no `<` follows, before a call's argument that compares",
      "ready = board.operator+(level > (limit));",
      0,
    ],
    [
      "a symbol of three tokens",
      "auto operator<=>(const Board &other) const;",
      0,
    ],
    ["the symbol for a pointer to a member", "Board operator->*(int pin);", 0],
    [
      "the longest symbol its touching tokens spell, as C++ reads it, though a shorter one's template arguments may end before a comparison",
      "ready = board.operator<<(level) > (limit);",
      0,
    ],
    [
      "a symbol a space ends and its template's arguments",
      "template <> bool operator< <Lamp>(Lamp a, Lamp b);",
      0,
    ],
    [
      "the call operator's own parentheses and its template's arguments",
      "board.operator()<int>(pin);",
      1,
    ],
    [
      "attributes, a list of them",
      "Board operator+ [[deprecated, nodiscard]] (Board other);",
      0,
    ],
    [
      "an attribute's argument",
      'Board operator+ [[deprecated("old")]] (Board other);',
      1,
    ],
    [
      "the call operator's own parentheses and an attribute",
      "int operator() [[nodiscard]] (int pin);",
      1,
    ],
    [
      "a conversion's type with qualifiers and a pointer's mark",
      "operator const vendor::Lamp *();",
      0,
    ],
    ["a conversion's type and a reference's `&`", "operator Lamp &();", 0],
    [
      "a conversion's type and `&&`, which C++ reads as a reference's mark",
      "operator bool &&();",
      0,
    ],
    ["a conversion's type that `::` starts", "operator ::vendor::Lamp();", 0],
    [
      "a conversion's type, past an attribute between its marks",
      "operator int * [[gnu::may_alias]] *();",
      0,
    ],
  ])(
    "reads the parentheses after an operator function's whole name, past %s",
    (_what, content, parenthesis) => {
      const tokens = tokensOf(content);

      expect(operatorParameters(tokens)).toBe(
        placeOf(tokens, "(", parenthesis),
      );
    },
  );

  it.each([
    ["a using-declaration's end", "using Base::operator();"],
    [
      "the comma before another declarator",
      "using Base::operator==, Base::operator();",
    ],
    ["a body", "operator {"],
    ["the end of the tokens", "operator"],
    ["a symbol at the end of the tokens", "member = &Board::operator+"],
    [
      "`||` and an operand in parentheses",
      "ready = &Board::operator+ || (setup(), false);",
    ],
    [
      "the conditional operator",
      "ready = &Board::operator+ ? (setup(), true) : false;",
    ],
    [
      "`||`, after a symbol `|` and `||` spell",
      "ready = &Board::operator| || (setup(), false);",
    ],
    ["`&&`", "ready = &Board::operator- && (setup(), true);"],
  ])(
    "reads no parentheses after an operator function's whole name before %s",
    (_what, content) => {
      expect(operatorParameters(tokensOf(content))).toBe(-1);
    },
  );

  it.each([
    ["a word only C++ keeps, in C++", "x = new Task;", false, "new", "new"],
    [
      "a word only C++ keeps, in C, which leaves it to names",
      "new *setup();",
      true,
      "new",
      "",
    ],
    ["a word C keeps, in C", "return x;", true, "return", "return"],
    ["a punctuator, in C", "x = y;", true, "=", "="],
    ["a name, in C", "x = y;", true, "y", "y"],
  ])("reads the word that %s is", (_what, content, inC, text, word) => {
    const tokens = CompilationTokens.of(
      content,
      inC ? "main.c" : "main.cpp",
      inC,
    );

    expect(tokens.word(placeOf(tokens, text))).toBe(word);
  });

  it.each([
    ["its symbol, one token", "x = &Flag::operator&& == y;", "=", 1],
    [
      "a symbol a space ends, which leaves the `||` after it whole",
      "x = &Board::operator| || y;",
      "|",
      1,
    ],
    [
      "the symbol its touching tokens spell, before `&&`",
      "x = &Flag::operator== && y;",
      "&&",
      0,
    ],
    [
      "an allocation function's word, before `&&`",
      "x = alloc == &Pool::operator new && y;",
      "&&",
      0,
    ],
    [
      "an array's deallocation function's word and `[]`",
      "x = &Pool::operator delete[] && y;",
      "&&",
      0,
    ],
    [
      "an array's allocation function's word and the `[]` spaces part from it",
      "x = &Pool::operator new [ ] && y;",
      "&&",
      0,
    ],
    [
      "an allocation function's word, before the brackets that close around it",
      "n = table[(sizeof &Pool::operator new)];",
      ")",
      0,
    ],
    [
      "an awaiting operator function's word",
      "x = &Task::operator co_await && y;",
      "&&",
      0,
    ],
    [
      "the call operator's parentheses, which a space parts",
      "subscribe(&Bell::operator ( ), handler);",
      ",",
      0,
    ],
    [
      "an alternative spelling, a token of its own, before a punctuator that touches it",
      "x = &Flag::operator bitor== y;",
      "=",
      1,
    ],
    [
      "a symbol an alternative spelling spells, its two tokens touching",
      "x = &Flag::operator not_eq == y;",
      "=",
      2,
    ],
    [
      "a punctuator an alternative spelling touches, which is a token of its own",
      "x = &Board::operator|or y;",
      "|",
      1,
    ],
    [
      "a symbol a comment parts from the punctuator after it",
      "x = &Flag::operator=/**/= y;",
      "=",
      2,
    ],
    ["its symbol, before `||`", "x = &Board::operator+ || y;", "|", 0],
    [
      "the call operator's symbol",
      "subscribe(&Bell::operator(), handler);",
      ",",
      0,
    ],
    ["a conversion's type", "x = &Lamp::operator bool;", ";", 0],
    ["a literal operator's suffix", 'x = &operator"" _km;', ";", 0],
  ])(
    "reads where an operator function's whole name no call follows ends, past %s",
    (_what, content, text, occurrence) => {
      const tokens = tokensOf(content);

      expect(tokens.pastOperatorName(placeOf(tokens, "operator"))).toBe(
        placeOf(tokens, text, occurrence),
      );
    },
  );

  it("reads the word `operator` in C as a name of its own, where no call follows it", () => {
    const tokens = CompilationTokens.of("x = operator + y ;", "main.c", true);

    expect(tokens.pastOperatorName(placeOf(tokens, "operator"))).toBe(
      placeOf(tokens, "+"),
    );
  });

  it.each([
    ["parentheses directly after it", "x = operator ( ) ;", 0],
    ["no symbol after it, which C has none of", "x = operator + ( a ) ;", -1],
  ])(
    "reads the word `operator` in C as a function's name, %s",
    (_what, content, expected) => {
      const tokens = CompilationTokens.of(content, "main.c", true);
      const parentheses = expected < 0 ? -1 : placeOf(tokens, "(", expected);

      expect(operatorParameters(tokens)).toBe(parentheses);
    },
  );

  it("reads no `<` in C as opening a template's arguments", () => {
    const tokens = CompilationTokens.of("f < int > ( x )", "main.c", true);

    expect(tokens.mayOpenTemplateArguments(1, 7)).toBe(false);
  });

  it.each([
    ["its `;`", "a b ; c", 0, 4, undefined, 2],
    ["the bracket that closes its group", "( a b ) c", 1, 5, undefined, 3],
    [
      "its `;`, past a group opened since",
      "a ( b ; c ) d ; e",
      0,
      9,
      undefined,
      7,
    ],
    ["`end`", "a b c ; d", 0, 2, undefined, 2],
    ["the first `>` it is asked for", "a b > c ;", 0, 5, ">", 2],
    [
      "the first `>` it is asked for, past a group opened since",
      "a ( > ) > ;",
      0,
      6,
      ">",
      4,
    ],
  ])(
    "reads where the part of a statement from a token ends: at %s, in %s",
    (_what, content, from, end, stop, expected) => {
      expect(tokensOf(content).endOfPart(from, end, stop)).toBe(expected);
    },
  );

  it.each([
    ["after a type's name", "Board setup ( )", true],
    ["after a word an operand follows", "return setup ( )", false],
    ["after a pointer's mark", "struct Board ; Board * setup ( )", true],
    ["after a reference's mark", "struct Board ; Board & setup ( )", true],
    ["after a pointer's marks", "struct Board ; Board * * setup ( )", true],
    [
      "after `&&` that may follow a type",
      "struct Board ; Board && setup ( ) ;",
      true,
    ],
    [
      "after a pointer's mark after a name no declaration gives a type, which no declaration starts with",
      "; ready * setup ( ) ;",
      false,
    ],
    [
      "after `&&` after a name no declaration gives a type",
      "; ready && setup ( ) ;",
      false,
    ],
    [
      "after a pointer's mark after a name a qualifier qualifies, which may name a type no declaration names",
      "; vendor :: type * setup ( ) ;",
      true,
    ],
    [
      "after a pointer's mark after a type's name GCC spells with a universal character name",
      String.raw`struct \U000000c9Board ; \U000000c9Board * setup ( ) ;`,
      true,
    ],
    [
      "after a pointer's mark after a type's name its declaration spells another way",
      String.raw`struct ÉBoard ; \u00c9Board * setup ( ) ;`,
      true,
    ],
    [
      "after a pointer's mark after a type's name its declaration spells by a character's Unicode name",
      String.raw`struct \N{LATIN CAPITAL LETTER E WITH ACUTE}Board ; ÉBoard * setup ( ) ;`,
      true,
    ],
    [
      "after a pointer's mark after a name with a character outside the basic set no declaration gives a type",
      String.raw`; \U000000c9ready * setup ( ) ;`,
      false,
    ],
    ["after a template's arguments", "Pick < int > setup ( )", true],
    ["after an attribute", "[ [ nodiscard ] ] setup ( )", true],
    ["after a namespace's qualifier", "vendor :: setup ( )", true],
    ["after a template's qualifier", "Pick < int > :: setup ( )", true],
    ["after `::` alone", ":: setup ( )", false],
    [
      "after `::` after a word an operand follows",
      "return :: setup ( )",
      false,
    ],
    ["after an operator", "= setup ( )", false],
  ])(
    "reads a name %s as one that may be declared there: %s",
    (_what, content, expected) => {
      const tokens = tokensOf(content);

      expect(tokens.mayBeDeclared(lastSetupIn(tokens))).toBe(expected);
    },
  );

  it.each(
    alsoWhereTheValuesNameTypes([
      ["a value a return gives", "return ready && setup ( )"],
      ["a value after an operator", "= scale * setup ( )"],
      ["a member", "= board . ready && setup ( )"],
      ["a qualified value", "return vendor :: ready && setup ( )"],
      ["a value `::` alone qualifies", "= :: ready && setup ( )"],
      [
        "a value `::` alone qualifies after a word an operand follows",
        "return :: ready && setup ( )",
      ],
      ["a dereferenced value", "return * ready && setup ( )"],
      ["a literal", "= 1 && setup ( )"],
      ["a parenthesized value", "= ( gain ) * setup ( )"],
      [
        "a parenthesized value `else` starts a statement with",
        "} else ( gain ) * setup ( )",
      ],
      ["a call in an expression", "return scale ( gain ) * setup ( )"],
      [
        "an explicit call of the call operator",
        "= board . operator ( ) ( ) * setup ( )",
      ],
      [
        "an explicit call of the subscript operator",
        "= board . operator [ ] ( 1 ) * setup ( )",
      ],
      [
        "an explicit call of an operator a `>` spells",
        "= board . operator > ( 1 ) * setup ( )",
      ],
      [
        "an explicit call of a conversion function",
        "= board . operator int ( ) * setup ( )",
      ],
      ["a value in a condition", "if ( ready && setup ( ) )"],
      [
        "a value in a condition a lambda's statement follows",
        "if ( ready && setup ( ) && run ( [ ] { ; } ) )",
      ],
      ["a value in a call's arguments", "= f ( ready && setup ( ) )"],
      ["a value in parentheses after an operator", "= ( ready && setup ( ) )"],
      [
        "a value in parentheses after an operator function's name no call follows",
        "= & Board :: operator + || ( ready * setup ( ) )",
      ],
    ]),
  )(
    "reads a name after an operation's mark after %s as no declaration's: %s",
    (_what, content) => {
      const tokens = tokensOf(content);

      expect(tokens.mayBeDeclared(lastSetupIn(tokens))).toBe(false);
    },
  );

  it.each([
    [
      "`&&`",
      "typedef int ready ; void f ( void ) { int ready = 1 ; ready && setup ( ) ; }",
      false,
    ],
    [
      "`&`",
      "typedef int ready ; void f ( void ) { int ready = 1 ; ready & setup ( ) ; }",
      false,
    ],
    [
      "`*`, which may make a pointer's declarator",
      "typedef int ready ; void f ( void ) { ready * setup ( ) ; }",
      true,
    ],
  ])(
    "reads a name after %s after a type's name in C, which has no references, as one that may be declared there or not: %s",
    (_mark, content, expected) => {
      const tokens = CompilationTokens.of(content, "main.c", true);

      expect(tokens.mayBeDeclared(lastSetupIn(tokens))).toBe(expected);
    },
  );

  it.each([
    ["`&` in C", "ready & setup", "&", true, true],
    ["`&&` in C", "ready && setup", "&&", true, true],
    ["`&` in C++, which has references", "ready & setup", "&", false, false],
    ["`*` in C, a pointer's mark", "ready * setup", "*", true, false],
  ])(
    "tells whether %s is a reference's mark C has none of",
    (_what, content, mark, inC, expected) => {
      const tokens = CompilationTokens.of(content, "main.c", inC);

      expect(tokens.isReferenceMarkInC(placeOf(tokens, mark))).toBe(expected);
    },
  );

  it.each([
    ["a keyword of a type", "unsigned", false, true],
    ["a qualifier", "const", false, true],
    ["a type operator", "decltype", false, true],
    ["`typename`, which names a type", "typename", false, true],
    ["a word only an operand follows", "sizeof", false, false],
    ["a name a declaration gives a type", "struct Board ; Board", false, true],
    ["a name the implementation reserves", "__int128", false, true],
    ["a name no declaration gives a type", "ready", false, false],
    ["a word only C++ keeps, in C++", "new", false, false],
    [
      "a word only C++ keeps, in C, which leaves it to names",
      "new",
      true,
      false,
    ],
  ])(
    "reads whether %s may spell a type: %s",
    (_what, content, inC, expected) => {
      const tokens = CompilationTokens.of(
        content,
        inC ? "main.c" : "main.cpp",
        inC,
      );

      expect(tokens.maySpellType(tokens.length - 1)).toBe(expected);
    },
  );

  it.each([
    ["a name", "ready", true],
    ["a qualifier", "const", false],
    ["a fundamental type", "int", false],
    ["a specifier", "static", false],
    ["the word a tag follows", "struct", false],
    ["a word an operand follows", "return", false],
    ["a punctuator", "*", false],
  ])(
    "reads whether %s may name a declarator: %s",
    (_what, content, expected) => {
      const tokens = tokensOf(content);

      expect(tokens.canNameDeclarator(0)).toBe(expected);
    },
  );

  it.each(
    alsoWhereTheValuesNameTypes([
      [
        "the word `operator` in C, which names no operator function there",
        "x = operator + ( ready * setup ( ) )",
      ],
      [
        "the word `operator` in C, a function's name its call's parentheses follow",
        "x = operator ( ready * setup ( ) )",
      ],
      [
        "the word `requires` in C, which starts no requirement there",
        "x = requires ( ready * setup ( ) )",
      ],
      [
        "the word `catch` in C, which starts no handler there",
        "x = catch ( ready * setup ( ) )",
      ],
    ]),
  )(
    "reads a name after an operation's mark in parentheses after %s, as no declaration's: %s",
    (_what, content) => {
      const tokens = CompilationTokens.of(content, "main.c", true);

      expect(tokens.mayBeDeclared(lastSetupIn(tokens))).toBe(false);
    },
  );

  it.each([
    ["a word an operand follows", "return * setup ( )"],
    ["a word an operand follows and another mark", "return * * setup ( )"],
    ["`sizeof`", "sizeof * setup ( )"],
    ["`else`, after which a statement starts", "} else * setup ( )"],
    ["`do`, after which a statement starts", "do * setup ( )"],
    ["`__extension__`, before an expression", "__extension__ * setup ( )"],
  ])(
    "reads a name after a mark an operand starts with, after %s, as no declaration's: %s",
    (_what, content) => {
      const tokens = tokensOf(content);

      expect(tokens.mayBeDeclared(lastSetupIn(tokens))).toBe(false);
    },
  );

  it.each([
    ["a statement's first name", "typedef int ready ; ready * setup ( ) ;"],
    [
      "a type a specifier comes before",
      "struct Board ; static Board * setup ( )",
    ],
    ["a comma, before another declarator", "int a , * setup ( )"],
    ["a parenthesis that groups a declarator", "Board ( * setup ( ) )"],
    ["a type an operand gives", "; decltype ( x ) * setup ( )"],
    [
      "a cast's operand after template arguments",
      "= static_cast < int > ( x ) * setup ( )",
    ],
    [
      "a type template arguments qualify",
      "return Pick < int > :: ready && setup ( )",
    ],
    [
      "a condition's statement, which may declare",
      "typedef int ready ; if ( ready && setup ( ) ; x )",
    ],
    [
      "a function's parameters",
      "typedef int ready ; void f ( ready * setup ( ) )",
    ],
    [
      "an object's parameters or initializer",
      "typedef int ready ; Widget w ( ready * setup ( ) )",
    ],
    [
      "a pointer to a function's parameters",
      "struct Board ; void ( * handler ) ( Board * setup ( ) )",
    ],
    [
      "an operator function's parameters",
      "typedef int ready ; Board operator + ( ready * setup ( ) )",
    ],
    [
      "the parameters of an operator function a long symbol its touching tokens spell names",
      "typedef int ready ; Board operator>>= ( ready * setup ( ) )",
    ],
    ["a handler's parameter", "struct Board ; } catch ( Board * setup ( ) )"],
  ])(
    "reads a name after a mark after %s as one that may be declared there: %s",
    (_what, content) => {
      const tokens = tokensOf(content);

      expect(tokens.mayBeDeclared(lastSetupIn(tokens))).toBe(true);
    },
  );

  it.each([
    ["none", "setup ( )", 0],
    ["a standard attribute", "[ [ nodiscard ] ] setup", 5],
    [
      "a standard attribute with a list and an argument",
      '[ [ deprecated ( "old" ) , nodiscard ] ] setup',
      10,
    ],
    ["a GNU attribute", "__attribute__ ( ( unused ) ) setup", 6],
    ["an alignment", "alignas ( 8 ) setup", 4],
    ["attributes in a row", "[ [ nodiscard ] ] alignas ( 8 ) setup", 9],
    ["a subscript's bracket, which is none", "[ 0 ] setup", 0],
    ["an attribute's word with no operand", "alignas setup", 0],
  ])("finds the token past %s: %s", (_what, content, expected) => {
    expect(tokensOf(content).pastAttributes(0)).toBe(expected);
  });

  it.each([
    ["an attribute's first bracket", "[ [ nodiscard ] ] setup", 0, true],
    ["an attribute's second bracket", "[ [ nodiscard ] ] setup", 1, false],
    ["a subscript's bracket", "a [ 0 ] = setup", 1, false],
  ])(
    "reads whether %s opens an attribute: %s",
    (_what, content, index, expected) => {
      expect(tokensOf(content).opensAttribute(index)).toBe(expected);
    },
  );

  it.each([
    ["a name", "} void setup ( ) ;", true],
    ["the global scope's `::`", "} :: Pin setup ( ) ;", true],
    ["a destructor's `~`", "} ~ Board ( ) ;", true],
    ["an attribute's `[[`", "} [ [ nodiscard ] ] int setup ( ) ;", true],
    ["a `,`", "} , setup", false],
    ["a `;`", "} ;", false],
    ["a call's `(`", "} ( )", false],
    ["a member's `.`", "} . setup", false],
    ["an operator", "} + setup", false],
    ["an operator a word spells", "} and setup", false],
    ["a body's `{`", "} { }", false],
    ["a subscript's `[`", "} [ 0 ]", false],
    ["nothing, past the end", "}", false],
  ])(
    "reads whether %s, past a brace's close, starts a declaration: %s",
    (_what, content, expected) => {
      expect(tokensOf(content).startsDeclaration(1)).toBe(expected);
    },
  );

  it.each([
    ["none", "( setup", 1],
    ["nothing before it", "setup", 0],
    ["a GNU attribute", "( __attribute__ ( ( cold ) ) setup", 1],
    [
      "GNU attributes in a row",
      "( __attribute__ ( ( cold ) ) __attribute ( ( used ) ) setup",
      1,
    ],
    ["a declaration's attribute", "( __declspec ( deprecated ) setup", 1],
    ["an alignment, which is none", "( alignas ( 8 ) setup", 5],
    ["a call's parentheses, which are none", "f ( x ) setup", 4],
    ["a standard attribute", "( [ [ gnu :: cold ] ] setup", 1],
    [
      "a GNU attribute and a standard one in a row",
      "( __attribute__ ( ( cold ) ) [ [ gnu :: hot ] ] setup",
      1,
    ],
    ["a subscript's brackets, which are none", "values [ 0 ] setup", 4],
  ])("finds where %s before a name starts: %s", (_what, content, expected) => {
    const tokens = tokensOf(content);

    expect(tokens.attributesStartBefore(lastSetupIn(tokens))).toBe(expected);
  });

  it.each([
    ["a linkage block's", 'extern "C" { }', '"C"', true],
    ["a declaration's", 'extern "C++" void setup ( ) ;', '"C++"', true],
    ["an argument's", 'setup ( "C" ) ;', '"C"', false],
    ["a word's after extern", "extern int setup ;", "int", false],
  ])(
    "reads %s string as a linkage's name: %s",
    (_what, content, word, expected) => {
      const tokens = tokensOf(content);
      const index = [...tokens].map((token) => token.text).indexOf(word);

      expect(tokens.namesLinkage(index)).toBe(expected);
    },
  );

  it.each([
    ["the file's", "using :: setup ;", true],
    ["a namespace's", "using vendor :: setup ;", true],
    ["a template's base's", "using Base < T > :: setup ;", true],
    ["a dependent type's", "using typename T :: setup ;", true],
    ["a type decltype gives", "using decltype ( x ) :: setup ;", true],
    ["one after another", "using vendor :: loop , :: setup ;", true],
    ["a pack's", "using Bases :: setup ... ;", true],
    ["an alias's type", "using Alias = :: setup ;", false],
    [
      "a namespace a using-directive names",
      "using namespace vendor :: setup ;",
      false,
    ],
    ["a qualified name in an expression", "x = vendor :: setup ;", false],
    [
      "a name after the using-declaration's end",
      "using :: loop ; x = :: setup ;",
      false,
    ],
    ["a name no declaration comes before", ":: setup ;", false],
    ["an unqualified name", "using setup ;", false],
    ["a call", "using :: setup ( ) ;", false],
  ])(
    "reads %s name as one a using-declaration declares: %s",
    (_what, content, expected) => {
      const tokens = tokensOf(content);

      expect(tokens.declaresInUsing(lastSetupIn(tokens))).toBe(expected);
    },
  );
});
