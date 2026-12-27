/**
 * E0982 through a real declared and resolved program: what each way to call a
 * function says of a wrong count, and the calls that stay silent.
 */
import { describe, it, expect } from "vitest";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import ArgumentCountAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/ArgumentCountAnalyzer";
import testAnalysisContextFor from "./testAnalysisContextFor";

const DECLARED = `
u32 none() { return 1; }

u32 one(u32 a) { return a; }

u32 two(u32 a, u32 b) { return a + b; }

void onTick() { }

struct Steps {
    one step;
    one[2] list;
}

scope Panel {
    u32 width(u32 scale) { return scale; }

    public u32 height(u32 scale, u32 offset) { return scale + offset; }
}
`;

type TOptions = Parameters<typeof testAnalysisContextFor>[1];

/** A C run, and a C++ one */
const C: TOptions = { cppMode: false };
const CPP: TOptions = { cppMode: true };

/** What E0982 says of the calls in `source`, declared after `DECLARED` */
function saysOf(source: string, options: TOptions): string[] {
  const { syntax, context } = testAnalysisContextFor(
    `${DECLARED}\n${source}`,
    options,
  );
  return new ArgumentCountAnalyzer(context)
    .analyze(syntax)
    .map((error) => `${error.code} ${error.message}`);
}

/** The same, of one expression in `main` */
const saysOfCall = (call: string, options: TOptions): string[] =>
  saysOf(`u32 main() { u32 value <- ${call}; }`, options);

/** What E0982 says of `source` in a program that answers `facts` instead */
function saysWhere(
  source: string,
  options: TOptions,
  facts: Partial<
    ReturnType<typeof testAnalysisContextFor>["context"]["program"]
  >,
): string[] {
  const { syntax, context } = testAnalysisContextFor(source, options);
  const program = { ...context.program, ...facts };
  return new ArgumentCountAnalyzer({ ...context, program })
    .analyze(syntax)
    .map((error) => error.message);
}

describe("ArgumentCountAnalyzer", () => {
  it.each([
    ["none(5)", "'none' takes 0 arguments, not 1"],
    ["one()", "'one' takes 1 argument, not 0"],
    ["two(1)", "'two' takes 2 arguments, not 1"],
    ["two(1, 2, 3)", "'two' takes 2 arguments, not 3"],
    ["global.two(1)", "'two' takes 2 arguments, not 1"],
    ["Panel.height(1)", "'height' takes 2 arguments, not 1"],
    ["one(two(1))", "'two' takes 2 arguments, not 1"],
    ["(1 = 1) ? none(1) : 2", "'none' takes 0 arguments, not 1"],
  ])("%s", (call, message) => {
    expect(saysOfCall(call, C)).toEqual([`E0982 ${message}`]);
    expect(saysOfCall(call, CPP)).toEqual([`E0982 ${message}`]);
  });

  it.each([
    "none()",
    "one(1)",
    "two(1, 2)",
    "two(one(1), none())",
    "global.two(1, 2)",
    "Panel.height(1, 2)",
  ])("a right count is silent: %s", (call) => {
    expect(saysOfCall(call, C)).toEqual([]);
  });

  it("a scope's function, bare and through `this`", () => {
    expect(
      saysOf(
        "scope Panel2 { u32 inner(u32 a) { return a; } " +
          "public u32 outer() { return inner() + this.inner(1, 2) + inner(1); } }",
        C,
      ),
    ).toEqual([
      "E0982 'inner' takes 1 argument, not 0",
      "E0982 'inner' takes 1 argument, not 2",
    ]);
  });

  it("a value of a callback type takes what its function does", () => {
    expect(
      saysOf(
        "u32 through(one callback, Steps steps) { " +
          "one local <- callback; " +
          "return callback() + local(1, 2) + steps.step() + steps.list[0](1, 2) " +
          "+ callback(1) + local(1) + steps.step(1) + steps.list[1](1); }",
        C,
      ),
    ).toEqual([
      "E0982 'callback' takes 1 argument, not 0",
      "E0982 'local' takes 1 argument, not 2",
      "E0982 'steps.step' takes 1 argument, not 0",
      "E0982 'steps.list[0]' takes 1 argument, not 2",
    ]);
  });

  it("an `ISR` value takes no arguments", () => {
    expect(
      saysOf("void handle(ISR handler) { handler(1); handler(); }", C),
    ).toEqual(["E0982 'handler' takes 0 arguments, not 1"]);
  });

  it("names the parameters of what is called, or says there are none", () => {
    const { syntax, context } = testAnalysisContextFor(
      `${DECLARED}
       void through(two pair, none empty, Steps steps, ISR handler) {
           two(1);
           pair(1);
           steps.list[1]();
           none(1);
           empty(1);
           handler(1);
       }`,
      C,
    );
    const none = "It has no parameters, so call it with no arguments.";
    expect(
      new ArgumentCountAnalyzer(context)
        .analyze(syntax)
        .map((error) => error.helpText),
    ).toEqual([
      "Pass one argument for each of its parameters: 'a', 'b'.",
      // A callback value takes what the function that is its type does
      "Pass one argument for each of its parameters: 'a', 'b'.",
      "Pass one argument for each of its parameters: 'a'.",
      none,
      none,
      none,
    ]);
  });

  describe("an argument that names a macro (`#define PAIR 1, 2`)", () => {
    const macros: TOptions = {
      ...C,
      replacements: { PAIR: " 1, 2", CAST: " ((uint32_t)5)" },
    };

    it.each([
      "two(PAIR)",
      "two(global.PAIR)",
      "two(PAIR + 1)",
      "two((PAIR))",
      "two(one(PAIR))",
    ])("may hold several, so too few are silent: %s", (call) => {
      expect(saysOfCall(call, macros)).toEqual([]);
    });

    it.each([
      ["two(CAST)", "'two' takes 2 arguments, not 1"],
      ["none(PAIR)", "'none' takes 0 arguments, not 1"],
      ["one(PAIR, 1)", "'one' takes 1 argument, not 2"],
    ])("is counted where it cannot help: %s", (call, message) => {
      expect(saysOfCall(call, macros)).toEqual([`E0982 ${message}`]);
    });

    it("may be a member's name, which C replaces too", () => {
      const member = (text: string): string[] =>
        saysOf("void main(Steps steps) { two(steps.step); }", {
          ...C,
          replacements: { step: text },
        });
      expect(member(" step, 2")).toEqual([]);
      expect(member(" step")).toEqual(["E0982 'two' takes 2 arguments, not 1"]);
    });

    it("may be any member, where some macros were not read", () => {
      const member = (isUnread: boolean): string[] =>
        saysWhere(
          `${DECLARED}\nvoid main(Steps steps) { two(steps.step); }`,
          C,
          { headerMacrosUnread: () => isUnread },
        );
      expect(member(true)).toEqual([]);
      expect(member(false)).toEqual(["'two' takes 2 arguments, not 1"]);
    });

    it("is not a declared `global.` name for that, where some were not read", () => {
      expect(
        saysWhere(
          `${DECLARED}\nu32 total <- 1;\nvoid main() { two(global.total); }`,
          C,
          { headerMacrosUnread: () => true },
        ),
      ).toEqual(["'two' takes 2 arguments, not 1"]);
    });

    it("may be any name nothing declares, where some macros were not read", () => {
      const unread = (isUnread: boolean): string[] =>
        saysWhere(
          `${DECLARED}\nvoid main(u32 declared) { two(UNSEEN); two(declared); }`,
          C,
          { headerMacrosUnread: () => isUnread },
        );
      const tooFew = "'two' takes 2 arguments, not 1";
      expect(unread(true)).toEqual([tooFew]);
      expect(unread(false)).toEqual([tooFew, tooFew]);
    });
  });
});

/** What C headers, by path, give a run: what they declare, and their text */
function headers(
  texts: Record<string, string>,
): Pick<TOptions, "headerTexts"> & { readonly symbolTable: SymbolTable } {
  const table = new SymbolTable();
  for (const [path, text] of Object.entries(texts)) {
    const { symbols } = CResolver.resolve(
      HeaderParser.parseC(text).syntax!,
      path,
      table,
    );
    table.addCSymbols(symbols);
  }
  return { symbolTable: table, headerTexts: texts };
}

describe("ArgumentCountAnalyzer, a C header's function", () => {
  const API = `
    typedef void VOID;
    typedef VOID NOTHING;
    int c_none(void);
    int c_void(VOID);
    int c_nothing(NOTHING);
    int c_two(int a, int b);
    int c_logged(const char *format, ...);
    void (*c_nested(int a, int b))(char);
    int c_open();
    int c_old(a, b) int a; int b; { return a; }
    int c_both();
    int c_both(int a, int b);
    typedef VOID hook_t(VOID);
    void c_hooked(void (*hook)(void));
    void c_plain(void hook(void));
    void c_typed(hook_t);
    int c_unread(int a, __typeof__(int) b);
  `;
  const says = (call: string, options: Partial<TOptions> = {}): string[] =>
    saysOf(`void main() { ${call}; }`, {
      ...C,
      ...headers({ "api.h": API }),
      ...options,
    });

  it.each([
    ["c_none(1)", "'c_none' takes 0 arguments, not 1"],
    ["c_void(1)", "'c_void' takes 0 arguments, not 1"],
    ["c_nothing(1)", "'c_nothing' takes 0 arguments, not 1"],
    ["c_two(1)", "'c_two' takes 2 arguments, not 1"],
    ["c_two(1, 2, 3)", "'c_two' takes 2 arguments, not 3"],
    ["global.c_two(1)", "'global.c_two' takes 2 arguments, not 1"],
    ["c_logged()", "'c_logged' takes at least 1 argument, not 0"],
    ["c_nested(1)", "'c_nested' takes 2 arguments, not 1"],
    // Its one parameter is a pointer to a function, which returns the `void`
    ["c_hooked()", "'c_hooked' takes 1 argument, not 0"],
    ["c_plain()", "'c_plain' takes 1 argument, not 0"],
    ["c_typed()", "'c_typed' takes 1 argument, not 0"],
    // C checks a call against the prototype, beside a declaration with none
    ["c_both(1)", "'c_both' takes 2 arguments, not 1"],
  ])("%s", (call, message) => {
    expect(says(call)).toEqual([`E0982 ${message}`]);
  });

  it.each([
    ["a right count", "c_two(1, 2)"],
    ["no arguments", "c_void()"],
    ["a pointer to a function that returns nothing", "c_hooked(onTick)"],
    ["a parameter spelled as that function", "c_plain(onTick)"],
    ["a parameter of a function type", "c_typed(onTick)"],
    ["a variadic function's own parameters", 'c_logged("a")'],
    ["what fills its `...`", 'c_logged("a", 1, 2)'],
    ["a function declared with `()`", "c_open(1, 2)"],
    ["an old-style definition", "c_old(1)"],
    ["a list its parser could not read", "c_unread(1, 2, 3)"],
    ["a name no header declares", "c_missing(1)"],
  ])("is silent for %s", (_case, call) => {
    expect(says(call)).toEqual([]);
  });

  it("is silent where a macro has the function's name", () => {
    expect(says("c_two(1)", { replacements: { c_two: null } })).toEqual([]);
  });

  it.each([
    ["two arguments", "PAIR", " 1, 2"],
    ["none", "EMPTY", ""],
  ])("is silent where an argument may be %s", (_count, name, replacement) => {
    const options = { replacements: { [name]: replacement } };
    for (const callee of ["c_none", "c_two", "c_logged"]) {
      expect(says(`${callee}(${name})`, options)).toEqual([]);
    }
  });

  it("is silent in a C++ run, where another declaration may overload it", () => {
    expect(says("c_two(1)", CPP)).toEqual([]);
  });

  it("is silent where two compiles read its header differently", () => {
    const { symbolTable } = headers({ "api.h": API });
    symbolTable.markDisputedHeaders(new Set(["api.h"]));
    expect(says("c_two(1)", { symbolTable })).toEqual([]);
  });

  /** The same, of a wrong count in a program that answers `facts` instead */
  const saysOfTwo = (facts: Parameters<typeof saysWhere>[2]): string[] =>
    saysWhere(
      "void main() { c_two(1); }",
      { ...C, ...headers({ "api.h": API }) },
      facts,
    );

  it("is silent where some of the file's macros were not read", () => {
    expect(saysOfTwo({ headerMacrosUnread: () => true })).toEqual([]);
  });

  it("judges only what the file's own headers declare", () => {
    const seen = (path: string) => ({
      seesForeignSymbol: (_file: string, symbol: { sourceFile: string }) =>
        symbol.sourceFile === path,
    });
    expect(saysOfTwo(seen("other.h"))).toEqual([]);
    expect(saysOfTwo(seen("api.h"))).toEqual([
      "'c_two' takes 2 arguments, not 1",
    ]);
  });

  it("leaves `safe_div` to E0884, though a header declares one", () => {
    expect(
      saysOf("void main() { safe_div(1); }", {
        ...C,
        ...headers({ "api.h": "int safe_div(int a, int b);" }),
      }),
    ).toEqual([]);
  });

  it("says where the function is declared, and that its header says what it takes", () => {
    const { syntax, context } = testAnalysisContextFor(
      "void main() { c_two(1); c_none(1); }",
      { ...C, ...headers({ "api.h": API }) },
    );
    expect(
      new ArgumentCountAnalyzer(context).analyze(syntax).map((error) => ({
        help: error.helpText,
        path: error.declaredAt?.sourcePath,
        line: error.declaredAt?.line,
      })),
    ).toEqual([
      {
        help: "Its header declares which arguments it takes.",
        path: "api.h",
        line: 7,
      },
      {
        help: "It has no parameters, so call it with no arguments.",
        path: "api.h",
        line: 4,
      },
    ]);
  });
});

describe("ArgumentCountAnalyzer, a value of a C function-pointer type", () => {
  const API = `
    typedef void VOID;
    typedef int (*pair_t)(int a, int b);
    typedef pair_t alias_t;
    typedef int (*none_t)(VOID);
    typedef int (*logged_t)(const char *format, ...);
    typedef int (*open_t)();
    typedef void (*hooked_t)(void (*hook)(void));
    typedef struct { pair_t typed; int (*spelled)(int a); } ops_t;
    extern ops_t g_ops;
    extern int (*g_pair)(int a, int b);
    extern pair_t g_pairs[2];
    extern void (*(*g_nested)(int a, int b))(char);
    typedef int (*unread_t)(int a, __typeof__(int) b);
  `;
  const PARAMETERS =
    "pair_t pair, alias_t alias, none_t none, logged_t logged, open_t open, " +
    "hooked_t hooked, unread_t unread, ops_t ops";
  const says = (call: string, options: Partial<TOptions> = {}): string[] =>
    saysOf(`void through(${PARAMETERS}) { ${call}; }`, {
      ...C,
      ...headers({ "api.h": API }),
      ...options,
    });

  it.each([
    ["pair(1)", "'pair' takes 2 arguments, not 1"],
    ["alias(1, 2, 3)", "'alias' takes 2 arguments, not 3"],
    ["none(1)", "'none' takes 0 arguments, not 1"],
    ["logged()", "'logged' takes at least 1 argument, not 0"],
    ["hooked()", "'hooked' takes 1 argument, not 0"],
    ["ops.typed(1)", "'ops.typed' takes 2 arguments, not 1"],
    ["ops.spelled()", "'ops.spelled' takes 1 argument, not 0"],
    ["g_ops.typed(1)", "'g_ops.typed' takes 2 arguments, not 1"],
    ["g_pair(1)", "'g_pair' takes 2 arguments, not 1"],
    ["g_pairs[1](1)", "'g_pairs[1]' takes 2 arguments, not 1"],
    ["g_nested(1)", "'g_nested' takes 2 arguments, not 1"],
  ])("%s, in C and in C++", (call, message) => {
    expect(says(call)).toEqual([`E0982 ${message}`]);
    expect(says(call, CPP)).toEqual([`E0982 ${message}`]);
  });

  it.each([
    "pair(1, 2)",
    "none()",
    'logged("a", 1, 2)',
    "ops.spelled(1)",
    "g_nested(1, 2)",
    "open(1, 2, 3)",
    "hooked(onTick)",
    "unread(1, 2, 3)",
  ])("is silent for %s", (call) => {
    expect(says(call)).toEqual([]);
  });

  it("counts none for `()` in a C++ run, where C leaves the count open", () => {
    const tooMany = "E0982 'open' takes 0 arguments, not 1";
    expect(says("open(1)", CPP)).toEqual([tooMany]);
    expect(says("open()", CPP)).toEqual([]);
    expect(says("open(1)")).toEqual([]);
  });

  it.each(["typed", "ops"])(
    "is silent where a macro has the name '%s' that it writes",
    (name) => {
      expect(says("ops.typed(1)", { replacements: { [name]: null } })).toEqual(
        [],
      );
    },
  );

  it.each([
    ["its typedef's", "alias(1)"],
    ["its struct's", "ops.spelled()"],
  ])("is silent where two compiles read %s header differently", (_, call) => {
    const { symbolTable } = headers({
      "types.h": "typedef int (*pair_t)(int a, int b);",
      "api.h":
        "typedef pair_t alias_t; typedef struct { int (*spelled)(int a); } ops_t;",
    });
    const options = { ...C, symbolTable };
    const source = `void through(alias_t alias, ops_t ops) { ${call}; }`;
    expect(saysOf(source, options)).toHaveLength(1);
    symbolTable.markDisputedHeaders(
      new Set([call.startsWith("alias") ? "types.h" : "api.h"]),
    );
    expect(saysOf(source, options)).toEqual([]);
  });
});

describe("ArgumentCountAnalyzer, a macro in the header's own parameter list", () => {
  /** C replaces it, and cnx reads the list as written: `int first TAIL` */
  const MACROS = `
    #define TAIL , int second
    #define SHARED int first, int second
    #define NOTHING
    #define NO_PARAMETERS void
    #define DEPTH unsigned short
    #define FIRST(type) type first
  `;
  const LISTS = [
    ["another parameter", "int first TAIL", 1],
    ["all of them", "SHARED", 1],
    ["none", "NO_PARAMETERS", 1],
    ["nothing", "NOTHING", 1],
  ] as const;
  const arguments_ = (count: number): string =>
    Array.from({ length: count }, (_, index) => index + 1).join(", ");

  /** What E0982 says of a call to a function, and to a pointer, of `list` */
  const says = (
    list: string,
    count: number,
    texts: Record<string, string>,
    options: Partial<TOptions> = {},
  ): string[] =>
    saysOf(
      `void through(called_t called) { listed(${arguments_(count)}); called(${arguments_(count)}); }`,
      {
        ...C,
        ...headers({
          ...texts,
          "api.h": `${texts["api.h"] ?? ""}
            void listed(${list}); typedef void (*called_t)(${list});`,
        }),
        ...options,
      },
    );

  it.each(LISTS)(
    "is silent where it may be %s, though the list spells one",
    (_which, list, spelled) => {
      for (const count of [spelled - 1, spelled + 1]) {
        expect(says(list, count, { "api.h": MACROS })).toEqual([]);
        // Another header's macro, which the list's own does not define
        expect(says(list, count, { "macros.h": MACROS })).toEqual([]);
      }
    },
  );

  it("is silent though the header takes the macro back after the list", () => {
    const text = `${MACROS}\n#undef TAIL`;
    expect(says("int first TAIL", 2, { "macros.h": text })).toEqual([]);
  });

  it.each([
    ["a type", "DEPTH depth, FIRST(int)"],
    ["a macro that is nothing beside a parameter", "NOTHING int a, int b"],
    ["no macro", "int a, int b"],
  ])("still judges a list whose macro is %s", (_which, list) => {
    expect(says(list, 1, { "api.h": MACROS })).toEqual([
      "E0982 'listed' takes 2 arguments, not 1",
      "E0982 'called' takes 2 arguments, not 1",
    ]);
    expect(says(list, 2, { "api.h": MACROS })).toEqual([]);
  });

  it("judges a pointer's list in a C++ run too, by the macros C++ alone sees", () => {
    const text = "#ifdef __cplusplus\n#define TAIL , int second\n#endif";
    expect(says("int first TAIL", 2, { "api.h": text }, CPP)).toEqual([]);
    expect(says("int first", 2, { "api.h": text }, CPP)).toEqual([
      "E0982 'called' takes 1 argument, not 2",
    ]);
  });
});
