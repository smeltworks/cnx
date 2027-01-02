import { describe, expect, it } from "vitest";
import CPointerArgumentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/CPointerArgumentAnalyzer";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";
import headerTable from "./headerTable";
import testAnalysisContextFor from "./testAnalysisContextFor";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import HeldCPointer from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/HeldCPointer";
import type IAnalysisContext from "../../../../../cnx/TRANSPILE/1-Analyze/types/IAnalysisContext";
import type IBaseAnalysisError from "../../../../../cnx/TRANSPILE/1-Analyze/types/IBaseAnalysisError";
import type IProgramSyntax from "../../../../../cnx/types/syntax/IProgramSyntax";

/** The analyzer's errors, given each argument's held C pointer as 2.1 decides it */
function analyzed(
  syntax: IProgramSyntax,
  context: IAnalysisContext,
): IBaseAnalysisError[] {
  const positions = ValuePositions.of(syntax, context);
  return new CPointerArgumentAnalyzer(context).analyze(
    syntax,
    positions,
    HeldCPointer.ofArguments(positions.sites, context),
  );
}

/**
 * #1991: the check walks 1.2's syntax. A call by name to a C function with a
 * pointer parameter is checked argument by argument; anything chained after
 * the call is not a call by name.
 */
const at = (body: string[]): string[] => {
  const symbolTable = new SymbolTable();
  for (const [name, type, isConst, isArray] of [
    ["take", "uint8_t *", false, false],
    ["peek", "const uint8_t *", false, false],
    ["any", "void *", false, false],
    ["fill", "uint8_t", false, true],
    ["scan", "uint8_t", true, true],
    ["poke", "char *", false, false],
  ] as const) {
    symbolTable.addCSymbol({
      name,
      kind: "function",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "uint8_t",
      // `uint8_t p[]`, as 1.3 records it: `[]` is a size of ""
      parameters: [
        {
          name: "p",
          type,
          isConst,
          isArray,
          ...(isArray ? { arrayDimensions: [""] } : {}),
        },
      ],
      parameterList: `${isConst ? "const " : ""}${type} p${isArray ? "[]" : ""}`,
    });
  }
  const source = ["void t() {", ...body.map((line) => `    ${line}`), "}"].join(
    "\n",
  );
  const { syntax, context } = testAnalysisContextFor(source, {
    symbolTable,
    cppMode: false,
  });
  return analyzed(syntax, context).map(
    (e) => `${e.code}@${e.span.line}:${e.span.column} ${e.message}`,
  );
};

describe("CPointerArgumentAnalyzer on 1.2's syntax (#1991)", () => {
  it("warns that cnx cannot see what a C function does with a pointer", () => {
    expect(at(["mut u8 b <- 1;", "take(b);", "any(b);"])).toEqual([
      "E0896@3:9 cnx cannot see how 'take' uses parameter 1, so passing 'b' to it is not memory safe",
      "E0896@4:8 cnx cannot see how 'any' uses parameter 1, so passing 'b' to it is not memory safe",
    ]);
  });

  it("rejects an argument of another type, spelt as written", () => {
    expect(at(["u16 w <- 1;", "take(w);"])).toEqual([
      "E0895@3:9 'w' is uint16_t, and parameter 1 of 'take' points to uint8_t",
    ]);
  });

  it("rejects a const argument only where the C pointer is not const", () => {
    expect(at(["u8 c <- 1;", "take(c);", "peek(c);"])).toEqual([
      "E0900@3:9 'c' is read-only uint8_t, and parameter 1 of 'take' is a pointer 'take' may write through",
      "E0896@4:9 cnx cannot see how 'peek' uses parameter 1, so passing 'c' to it is not memory safe",
    ]);
  });

  it("rejects a read-only array only where the C array is not const (#986)", () => {
    expect(
      at([
        "u8[4] r <- [0*];",
        "mut u8[4] m <- [0*];",
        "fill(r);",
        "fill(m);",
        "scan(r);",
      ]),
    ).toEqual([
      "E0900@4:9 'r' is read-only, and parameter 1 of 'fill' is an array 'fill' may write through",
    ]);
  });

  it("checks a call with something chained after it (#2473)", () => {
    expect(at(["u8 b <- 1;", "u8 r <- take(b)[0];"])).toEqual([
      "E0900@3:17 'b' is read-only uint8_t, and parameter 1 of 'take' is a pointer 'take' may write through",
    ]);
  });
});

// #2205 (ADR-035): a value no variable holds reaches an array parameter as a
// temporary of its shape, so C's write to it is lost
describe("CPointerArgumentAnalyzer on an array parameter given a value (#2205)", () => {
  it("rejects one for an array C may write, and passes one for a const array", () => {
    expect(
      at(["fill([1, 2]);", 'fill("ab");', "scan([1, 2]);", 'scan("ab");']),
    ).toEqual([
      "E0915@2:9 cannot pass '[1, 2]' to parameter 1 of 'fill', which 'fill' may write through: it is not a variable, so the write would be lost",
      `E0915@3:9 cannot pass '"ab"' to parameter 1 of 'fill', which 'fill' may write through: it is not a variable, so the write would be lost`,
    ]);
  });

  // ADR-046: a literal's characters are C's where C takes the literal itself,
  // and a literal that fills an array is copied into it
  it("rejects a string literal C takes as a char* it may write through", () => {
    expect(at(['poke("ab");'])).toEqual([
      `E0900@2:9 '"ab"' is a C string, whose characters cnx does not write, and argument 1 of 'poke' is a 'char *' C may write through`,
    ]);
  });
});

describe("CPointerArgumentAnalyzer through `global.` (#2103)", () => {
  it("takes a typedef and the struct tag it aliases as one type (#958)", () => {
    const symbolTable = headerTable(
      "c",
      "typedef struct _widget_t { int v; } widget_t; void poke(widget_t *w);",
    );
    const { syntax, context } = testAnalysisContextFor(
      "void t(mut _widget_t w) {\n    global.poke(w);\n}",
      { symbolTable, cppMode: false },
    );
    expect(analyzed(syntax, context).map((e) => e.code)).toEqual(["E0896"]);
  });

  // #1609: a type goes by its tag and by every typedef of it, in a C header and
  // a C++ one. Only a C typedef of a struct's own tag was known, so a `byte_t`
  // value was no `byte_t`. E0896 is the call accepted, with its warning.
  it.each([
    ["a struct by its tag", "typedef struct s { int x; } Dev;", "Dev", "E0896"],
    [
      "a struct by a typedef of its typedef",
      "typedef struct { int x; } First; typedef First Dev;",
      "First",
      "E0896",
    ],
    [
      "an enum by a typedef of its typedef",
      "typedef enum { A } First; typedef First Dev;",
      "First",
      "E0896",
    ],
    ["a number by its typedef", "typedef uint8_t Dev;", "Dev", "E0896"],
    ["a number by its own name", "typedef uint8_t Dev;", "uint8_t", "E0896"],
    [
      "an array of it",
      "typedef struct { int x; } First; typedef First Dev[2];",
      "First",
      "E0895",
    ],
    [
      "another struct of the same shape",
      "typedef struct { int x; } First; typedef struct { int x; } Dev;",
      "First",
      "E0895",
    ],
    [
      "a number of a type the target sizes (#1978)",
      "typedef unsigned long Dev;",
      "uint64_t",
      "E0895",
    ],
  ])("judges %s", (_what, types, valueType, code) => {
    const header = `${types} extern ${valueType} value; void take(const Dev *p);`;
    for (const language of ["c", "cpp"] as const) {
      const { syntax, context } = testAnalysisContextFor(
        "void t() {\n    take(value);\n}",
        {
          symbolTable: headerTable(language, header),
          cppMode: language === "cpp",
        },
      );
      expect(
        analyzed(syntax, context).map((e) => e.code),
        language,
      ).toEqual([code]);
    }
  });

  /** The codes a call reports, its header's parameters settled as 1.4 settles them */
  const settledCodes = (
    language: "c" | "cpp",
    header: string,
    source: string,
  ): string[] => {
    const symbolTable = headerTable(language, header);
    symbolTable.settleParameterTypedefs();
    const { syntax, context } = testAnalysisContextFor(source, {
      symbolTable,
      cppMode: language === "cpp",
    });
    return analyzed(syntax, context).map((e) => e.code);
  };

  // #2944 review: a call's overloads were read from the header cnx read as
  // C alone where one declared the name, so the write through the other
  // header's pointer went unseen, and 2.2 wrote `&fixed` for it
  describe("on a name a header read as C and one read as C++ each declare", () => {
    const codes = (body: string): string[] => {
      const symbolTable = headerTable(
        "cpp",
        "void fill(uint32_t *out); void same(void); uint8_t *grab(int which); uint32_t *hold(int which);",
        headerTable(
          "c",
          "void fill(void); void same(void); uint32_t *grab(void); uint32_t *hold(void); uint32_t sum(const uint8_t cells[4]);",
        ),
      );
      const { syntax, context } = testAnalysisContextFor(
        `void t() {\n${body}\n}`,
        { symbolTable, cppMode: true },
      );
      return analyzed(syntax, context).map((e) => e.code);
    };

    it("judges a read-only argument against the overload the C++ header declares", () => {
      expect(codes("    u32 fixed <- 5;\n    fill(fixed);")).toEqual(["E0900"]);
    });

    // NEGATIVE CONTROL -- a `mut` argument may be written through, and a
    // call with no argument reaches the overload the C header declares
    it.each([
      ["    mut u32 filled <- 5;\n    fill(filled);", ["E0896"]],
      ["    fill();", []],
      ["    same();", []],
    ])("takes %j", (body, expected) => {
      expect(codes(body)).toEqual(expected);
    });

    // What a call gives was read from the C header alone too: `grab(1)`
    // reaches the C++ header's function, which returns the bytes `sum`
    // takes, and was refused as the C header's pointer to words (E0895).
    // A pointer cnx reads no type of is left to C++, with E0896's warning
    it("reads no one type of a call whose overloads return different ones", () => {
      expect(codes("    u32 total <- sum(grab(1));")).toEqual(["E0896"]);
    });

    // NEGATIVE CONTROL -- each header's function returns words, whichever
    // the call reaches, and `sum` takes bytes
    it("still refuses a call whose overloads all return another pointer", () => {
      expect(codes("    u32 total <- sum(hold(1));")).toEqual(["E0895"]);
    });
  });

  // #1609: a member's `*`, `const` or `(` was read as the pointer's own, so
  // an element was no such struct (E0895), or a write through it went unseen
  describe.each([
    "int x;",
    "volatile int x;",
    "const int x; int y;",
    "const char *name;",
    "void (*start)(void);",
  ])("on a pointer to a struct with no name, of { %s }", (members) => {
    const header = `typedef struct { ${members} } Devs[2], *Ref; extern Devs value; void take(Ref p);`;

    it.each([
      [
        "an element of its array",
        "void t() {\n    take(value[1]);\n}",
        "E0896",
      ],
      [
        "a read-only pointer to it",
        "void t(Ref device) {\n    take(device);\n}",
        "E0900",
      ],
    ])("judges %s", (_what, source, code) => {
      expect(settledCodes("c", header, source)).toEqual([code]);
      expect(settledCodes("cpp", header, source)).toEqual([code]);
    });
  });

  it.each([
    ["First", "E0895"],
    ["Second", "E0896"],
  ])(
    "tells two structs with no name apart by their members: %s",
    (type, code) => {
      expect(
        settledCodes(
          "c",
          "typedef struct { int x; } *First; typedef struct { int y; } *Second; void take(Second p);",
          `void t(mut ${type} device) {\n    take(device);\n}`,
        ),
      ).toEqual([code]);
    },
  );

  // avr-libc declares each `<stdint.h>` name with GCC's `mode` attribute on
  // `unsigned int`. Read by their specifiers every width was one type, so a
  // pointer to bytes was passed for a pointer to words with no E0895
  describe("on <stdint.h> names a mode attribute types", () => {
    const header = [
      "typedef unsigned int uint8_t __attribute__((__mode__(__QI__)));",
      "typedef unsigned int uint32_t __attribute__((__mode__(__SI__)));",
      "extern uint8_t *bytes;",
      "extern uint32_t *words;",
      "void fill(uint32_t *out);",
    ].join("\n");

    it.each(["c", "cpp"] as const)(
      "tells a pointer to bytes from a pointer to words (%s)",
      (language) => {
        expect(
          settledCodes(language, header, "void t() {\n    fill(bytes);\n}"),
        ).toEqual(["E0895"]);
      },
    );

    // NEGATIVE CONTROL -- the pointer the parameter names is passed
    it.each(["c", "cpp"] as const)(
      "takes a pointer to words (%s)",
      (language) => {
        expect(
          settledCodes(language, header, "void t() {\n    fill(words);\n}"),
        ).toEqual(["E0896"]);
      },
    );
  });

  it("checks `global.f(a)` as it checks `f(a)`", () => {
    expect(at(["u8 c <- 1;", "global.take(c);"])).toEqual([
      "E0900@3:16 'c' is read-only uint8_t, and parameter 1 of 'take' is a pointer 'take' may write through",
    ]);
  });
});

describe("CPointerArgumentAnalyzer on a pointer to a pointer (#2745)", () => {
  // `name_of(const char** out)` stores a new string in its argument;
  // `first_length(const char* const* names)` reads one; `edit_name(char**)`
  // may also write the characters
  const pointers = (body: string[]): string[] => {
    const symbolTable = new SymbolTable();
    for (const [name, type, isConst] of [
      ["name_of", "char**", true],
      ["first_length", "char* const*", true],
      ["edit_name", "char**", false],
      ["fill", "uint8_t*", false],
    ] as const) {
      symbolTable.addCSymbol({
        name,
        kind: "function",
        sourceLanguage: ESourceLanguage.C,
        sourceFile: "names.h",
        span: TestSourceSpan.at(1),
        visibility: "public",
        type: "uint32_t",
        parameters: [
          {
            name: "p",
            type,
            isConst,
            isArray: false,
            ...(name === "fill" && { isVolatile: true }),
          },
        ],
        parameterList: `${name === "fill" ? "volatile " : ""}${isConst ? "const " : ""}${type} p`,
      });
    }
    const source = [
      "void t() {",
      ...body.map((line) => `    ${line}`),
      "}",
    ].join("\n");
    const { syntax, context } = testAnalysisContextFor(source, {
      symbolTable,
      cppMode: false,
    });
    return analyzed(syntax, context)
      .filter((e) => e.code !== "E0896")
      .map(
        (e) =>
          `${e.code}@${e.span.line}:${e.span.column} ${e.message} | ${e.helpText}`,
      );
  };

  it("rejects a read-only binding the callee may store a new pointer in", () => {
    expect(pointers(['cstring name <- "abc";', "name_of(name);"])).toEqual([
      "E0900@3:12 'name' is read-only, and parameter 1 of 'name_of' is a pointer to a pointer 'name_of' may write through | Declare 'name' `mut`, or declare the C parameter const char* const*.",
    ]);
  });

  it("offers a const parameter that keeps what it points to volatile", () => {
    expect(pointers(["u8 level <- 0;", "fill(level);"])).toEqual([
      "E0900@3:9 'level' is read-only uint8_t, and parameter 1 of 'fill' is a pointer 'fill' may write through | Declare 'level' `mut`, or declare the C parameter const volatile uint8_t*.",
    ]);
  });

  it("accepts a mut binding, and one the callee writes nothing through", () => {
    expect(
      pointers([
        'mut cstring text <- "abc";',
        "name_of(text);",
        'cstring name <- "abc";',
        "first_length(name);",
      ]),
    ).toEqual([]);
  });

  it("asks a C string's characters what the callee writes through", () => {
    expect(
      pointers(['mut cstring text <- "abc";', "edit_name(text);"]).map((line) =>
        line.slice(0, line.indexOf(" ")),
      ),
    ).toEqual(["E0900@3:14"]);
  });
});

describe("CPointerArgumentAnalyzer on a variadic C callee (#2117)", () => {
  // E0896 on the format, which cnx cannot see `stdio.h` read, is #1991's
  const variadic = (body: string[]): string[] => {
    const symbolTable = new SymbolTable();
    for (const [name, parameters] of [
      ["sscanf", ["s", "f"]],
      ["printf", ["f"]],
    ] as const) {
      symbolTable.addCSymbol({
        name,
        kind: "function",
        sourceLanguage: ESourceLanguage.C,
        sourceFile: "stdio.h",
        span: TestSourceSpan.at(1),
        visibility: "public",
        type: "int",
        parameters: parameters.map((p) => ({
          name: p,
          type: "const char *",
          isConst: true,
          isArray: false,
        })),
        parameterList: [
          ...parameters.map((p) => `const char *${p}`),
          "...",
        ].join(", "),
        isVariadic: true,
      });
    }
    const source = [
      "void t() {",
      ...body.map((line) => `    ${line}`),
      "}",
    ].join("\n");
    const { syntax, context } = testAnalysisContextFor(source, {
      symbolTable,
      cppMode: false,
    });
    return analyzed(syntax, context)
      .filter((e) => e.code !== "E0896")
      .map((e) => `${e.code}@${e.span.line}:${e.span.column}`);
  };

  it("accepts a mut variable a conversion fills", () => {
    expect(
      variadic(["mut i32 p <- 0;", 'global.sscanf("7", "%d", p);']),
    ).toEqual([]);
  });

  it("rejects a read-only variable a conversion fills (E0900)", () => {
    expect(variadic(["i32 p <- 0;", 'global.sscanf("7", "%d", p);'])).toEqual([
      "E0900@3:29",
    ]);
  });

  it("rejects a conversion's argument that is no variable (E0915)", () => {
    expect(variadic(['global.sscanf("7", "%d", 5);'])).toEqual(["E0915@2:29"]);
  });

  it("rejects a format that is not a string literal (E0930)", () => {
    expect(
      variadic([
        'string<4> f <- "%d";',
        "mut i32 p <- 0;",
        'global.sscanf("7", f, p);',
      ]),
    ).toEqual(["E0930@4:23"]);
  });

  it("takes a read-only array past printf's format as one it may write", () => {
    expect(
      variadic([
        "u8[2] b <- [1, 2];",
        "i32 v <- 1;",
        'global.printf("%s", b, v);',
      ]),
    ).toEqual(["E0900@4:24"]);
  });
});

describe("CPointerArgumentAnalyzer on a pointer to a C function type", () => {
  /** The diagnostics for `body`, run in a function given `HandlerPtr h` */
  const through = (body: string[]): string[] => {
    const symbolTable = new SymbolTable();
    const tree = HeaderParser.parseC(
      [
        "typedef unsigned char uint8_t;",
        "typedef unsigned char Handler(int);",
        "typedef unsigned char (*HandlerPtr)(int);",
        "unsigned char twice(int value);",
        "void register_handler(Handler *handler);",
        "void take(uint8_t *bytes);",
      ].join("\n"),
    ).syntax;
    symbolTable.addCSymbols(
      CResolver.resolve(tree!, "api.h", symbolTable).symbols,
    );
    const source = [
      "void t(HandlerPtr h) {",
      ...body.map((line) => `    ${line}`),
      "}",
    ].join("\n");
    const { syntax, context } = testAnalysisContextFor(source, {
      symbolTable,
      cppMode: false,
    });
    return analyzed(syntax, context).map(
      (e) => `${e.code}@${e.span.line}:${e.span.column}`,
    );
  };

  it("takes a read-only function pointer of the same type", () => {
    expect(through(["register_handler(h);"])).toEqual([]);
  });

  it("takes a function, with nothing to warn about", () => {
    expect(through(["register_handler(twice);"])).toEqual([]);
  });

  // NEGATIVE CONTROL: a pointer to an object is still checked
  it("still checks a pointer to an object", () => {
    expect(through(["take(h);", "mut u8 b <- 1;", "take(b);"])).toEqual([
      "E0895@2:9",
      "E0896@4:9",
    ]);
  });
});

describe("CPointerArgumentAnalyzer on a call two or more overloads can take (#2783)", () => {
  /** The diagnostics for `body` in a C++ run, given `mut Gadget g` and `mut Dev d` */
  const overloaded = (body: string[]): string[] => {
    const symbolTable = new SymbolTable();
    const tree = HeaderParser.parseC(
      [
        "typedef int int32_t;",
        "typedef struct Dev Dev;",
        "typedef struct Widget Widget;",
        "typedef struct Gadget Gadget;",
        "Dev *dev_open(void);",
        "Gadget *gadget_open(void);",
        "int32_t pick(Widget *widget);",
        "int32_t pick(Dev *dev);",
        "int32_t stash(Widget *widget);",
        "int32_t stash(Gadget **slot);",
        "int32_t mix(Widget *widget);",
        "int32_t mix(int32_t value);",
        "int32_t count(int32_t total, Widget *widget);",
        "int32_t count(int32_t total, ...);",
        "int32_t place(Widget *widget);",
        "int32_t place(Widget *widget, ...);",
        "int32_t place(Dev *dev);",
      ].join("\n"),
    ).syntax;
    symbolTable.addCSymbols(
      CResolver.resolve(tree!, "devices.h", symbolTable).symbols,
    );
    const source = [
      "void t() {",
      "    mut Gadget g <- gadget_open();",
      "    mut Dev d <- dev_open();",
      ...body.map((line) => `    ${line}`),
      "}",
    ].join("\n");
    const { syntax, context } = testAnalysisContextFor(source, {
      symbolTable,
      cppMode: true,
    });
    return analyzed(syntax, context)
      .filter((e) => e.code !== "E0896")
      .map(
        (e) =>
          `${e.code}@${e.span.line}:${e.span.column} ${e.message} | ${e.helpText}`,
      );
  };

  it("rejects a handle no overload takes, as it is or by its address", () => {
    expect(overloaded(["i32 chosen <- pick(g);"])).toEqual([
      "E0895@4:23 'g' is Gadget, and no overload of 'pick' this call can reach takes it as argument 1 | A pointer is passed as it is, or by its address to a parameter one pointer deeper; neither 'g' nor its address is any of the parameters the overloads take there: Widget*, Dev*.",
    ]);
  });

  // NEGATIVE CONTROLS: an overload that takes the handle, as it is or by its
  // address, is the one C++ picks
  it("accepts a handle one overload takes as it is", () => {
    expect(overloaded(["i32 chosen <- pick(d);"])).toEqual([]);
  });

  it("accepts a handle one overload takes by its address", () => {
    expect(overloaded(["i32 stashed <- stash(g);"])).toEqual([]);
  });

  it("rules nothing out where an overload's parameter is not a pointer it judges", () => {
    expect(overloaded(["i32 mixed <- mix(g);"])).toEqual([]);
  });

  it("rules nothing out where an overload takes the argument through `...`", () => {
    expect(overloaded(["i32 counted <- count(1, g);"])).toEqual([]);
  });

  it("names each type the overloads take once", () => {
    expect(overloaded(["i32 placed <- place(g);"])).toEqual([
      "E0895@4:24 'g' is Gadget, and no overload of 'place' this call can reach takes it as argument 1 | A pointer is passed as it is, or by its address to a parameter one pointer deeper; neither 'g' nor its address is any of the parameters the overloads take there: Widget*, Dev*.",
    ]);
  });
});

describe("CPointerArgumentAnalyzer on a slot whose function type has an array parameter (#2776)", () => {
  /**
   * The diagnostics for `body`, given `mut Callback handler`. `Handler`'s
   * parameter is an array, which C reads as `int32_t *`, so `Handler *` is
   * `Callback`'s type; `Other` returns another type.
   */
  const slots = (body: string[], cppMode: boolean): string[] => {
    const symbolTable = new SymbolTable();
    const tree = HeaderParser.parseC(
      [
        "typedef int int32_t;",
        "typedef short int16_t;",
        "typedef unsigned char uint8_t;",
        "typedef uint8_t (*Callback)(int32_t *values);",
        "typedef uint8_t Handler(int32_t values[2]);",
        "typedef int16_t Other(int32_t values[2]);",
        "uint8_t c_sum(int32_t *values);",
        "void take_slot(Handler **slot);",
        "void take_other(Other **slot);",
      ].join("\n"),
    ).syntax;
    symbolTable.addCSymbols(
      CResolver.resolve(tree!, "slots.h", symbolTable).symbols,
    );
    const source = [
      "void t() {",
      "    mut Callback handler <- c_sum;",
      ...body.map((line) => `    ${line}`),
      "}",
    ].join("\n");
    const { syntax, context } = testAnalysisContextFor(source, {
      symbolTable,
      cppMode,
    });
    return analyzed(syntax, context).map(
      (e) => `${e.code}@${e.span.line}:${e.span.column} ${e.message}`,
    );
  };

  // Read as `uint8_t (int32_t)`, its array parameter as its element, the
  // slot was a pointer to another function type: a false E0895
  it.each([
    ["C", false],
    ["C++", true],
  ])(
    "rules nothing out for the function type %s reads the array as",
    (_mode, cppMode) => {
      expect(slots(["take_slot(handler);"], cppMode)).toEqual([]);
    },
  );

  // NEGATIVE CONTROL: the call is judged; a result of another type differs
  it.each([
    ["C", false],
    ["C++", true],
  ])(
    "rejects a slot for a function type of another result in %s",
    (_mode, cppMode) => {
      expect(slots(["take_other(handler);"], cppMode)).toEqual([
        "E0895@3:15 'handler' is Callback, and parameter 1 of 'take_other' points to Other*",
      ]);
    },
  );
});
