import { describe, expect, it } from "vitest";

import BitAccessAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/BitAccessAnalyzer";
import testAnalysisContextFor from "./testAnalysisContextFor";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";

/**
 * #1322. ADR-007's bit access: E0856 (deeper than the base's shape allows) and
 * E0888 (a float bit range read at file scope).
 *
 * Both read the lexical frames, run against the program 1.4 built for the
 * source.
 */
const errors = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new BitAccessAnalyzer(context).analyze(syntax);
};

describe("BitAccessAnalyzer (E0856)", () => {
  it("rejects a second subscript on a scalar, as a read AND as a write", () => {
    // A target is an `assignmentTarget`, not a postfix expression -- a
    // different node type. Reading only expressions caught neither fixture.
    const found = errors(
      [
        "u8 flags <- 0;",
        "void f() {",
        "    flags[4][3] <- 5;",
        "    u8 v <- flags[4][3];",
        "}",
      ].join("\n"),
    );
    expect(found.map((e) => [e.code, e.span.line])).toEqual([
      ["E0856", 3],
      ["E0856", 4],
    ]);
    expect(found[0].message).toContain("a scalar 'u8'");
  });

  it("allows one subscript per dimension plus one bit index", () => {
    expect(
      errors(
        [
          "void f() {",
          "    u8 flags <- 0;",
          "    u8[4] arr;",
          "    u8[2][3] grid;",
          "    bool a <- flags[4];",
          "    bool b <- arr[1][4];",
          "    bool c <- grid[1][2][4];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("says nothing about a base whose type is not bit-indexable", () => {
    // A string is a char array with its own rules and a bitmap is E0883's.
    expect(
      errors('void f() {\n    string<8> s <- "hi";\n    u8 c <- s[0][1];\n}'),
    ).toEqual([]);
  });
});

describe("BitAccessAnalyzer (E0888)", () => {
  it("rejects a float bit RANGE at file scope", () => {
    const [found] = errors("f32 value <- 1.5;\nu32 bits <- value[0, 8];");
    expect(found.code).toBe("E0888");
    expect(found.message).toContain("value[0, 8]");
  });

  it("accepts the same bits inside a function, at any length", () => {
    expect(
      errors(
        [
          "void f() {",
          "    f32 local <- 1.5;",
          "    u32 bits <- local[0, 8];",
          "    bool topBit <- local[31];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("rejects one bit at file scope, spelled either way (#1691)", () => {
    // ADR-007 §1: `value[31]` is `value[31, 1]`, read through the same union
    const found = errors(
      [
        "f32 value <- 1.5;",
        "bool topBit <- value[31];",
        "bool same <- value[31, 1];",
      ].join("\n"),
    );
    expect(found.map((e) => e.code)).toEqual(["E0888", "E0888"]);
  });
});

describe("BitAccessAnalyzer (E0890)", () => {
  const e0890 = (body: string[]) =>
    errors(
      [
        "bitmap8 Mode {",
        "    fast,",
        "    slow,",
        "    level[6]",
        "}",
        "register GpioPort {",
        "    0x00 rw u32 DR,",
        "    0x04 wo u32 DR_SET,",
        "}",
        "GpioPort GPIO(0x40000000);",
        "u8[4] arr <- [0*];",
        "Mode[4] modes;",
        "volatile u8 volatileIndex <- 0;",
        "u32 word <- 0;",
        "u8 idx() {",
        "    return 1;",
        "}",
        "void f() {",
        "    u8 i <- 2;",
        ...body,
        "}",
      ].join("\n"),
    ).filter((e) => e.code === "E0890");

  it("rejects a side effect in a read-modify-write target", () => {
    const found = e0890([
      "    arr[idx()][3] <- true;",
      "    word[idx()] <- true;",
      "    arr[volatileIndex][2, 4] <- 5;",
      "    modes[idx()].fast <- true;",
      "    GPIO.DR[idx()] <- true;",
    ]);
    expect(found.map((e) => e.span.line)).toEqual([20, 21, 22, 23, 24]);
    expect(found[0].message).toBe(
      "'idx()' would be evaluated twice: 'arr[idx()][3]' is read and then written back",
    );
  });

  it("accepts a write that evaluates its target once", () => {
    expect(
      e0890([
        "    arr[idx()] <- 7;",
        "    GPIO.DR_SET[idx()] <- true;",
        "    arr[i][3] <- true;",
        "    modes[i].slow <- true;",
        "    arr[idx()] +<- 1;",
      ]),
    ).toEqual([]);
  });

  // #1991: a compound write is E0857's, so this rule does not report it too
  it("leaves a compound write to E0857", () => {
    expect(e0890(["    word[idx()] +<- 1;"])).toEqual([]);
  });

  it("reports every subscript with a side effect", () => {
    const found = e0890(["    arr[idx()][volatileIndex] <- true;"]);
    expect(found.map((e) => e.span.column)).toEqual([8, 15]);
  });
});

// #1991: read off 1.2's syntax, so a chain rooted at `this.` and a property
// after the subscripts are asserted directly.
describe("BitAccessAnalyzer -- rooted chains and leading subscripts (E0856)", () => {
  const e0856 = (source: string) =>
    errors(source)
      .filter((e) => e.code === "E0856")
      .map((e) => [e.span.line, e.span.column]);

  it("counts the subscripts after `this.x`, not the member", () => {
    expect(
      e0856(
        [
          "scope S {",
          "    u8 x;",
          "    public void f() {",
          "        bool b <- this.x[1][2];",
          "    }",
          "}",
        ].join("\n"),
      ),
    ).toEqual([[4, 18]]);
  });

  it("stops counting at the first operation that is not a subscript", () => {
    expect(
      e0856(
        ["u8[4] a;", "void f() {", "    u32 n <- a[0][1].length;", "}"].join(
          "\n",
        ),
      ),
    ).toEqual([]);
  });
});

describe("BitAccessAnalyzer -- struct fields (E0856, #1114)", () => {
  const e0856 = (source: string) =>
    errors(source)
      .filter((e) => e.code === "E0856")
      .map((e) => [e.span.line, e.message]);
  const types = [
    "struct Inner { u8 header; }",
    "struct Packet { u8 header; u8[4] bytes; u8[2][3] cells; Inner inner; }",
    "Packet p;",
    "Packet[2] packets;",
  ];

  it("measures a field by its own shape, not the root struct's", () => {
    expect(
      e0856(
        [
          ...types,
          "void f() {",
          "    p.header[4][3] <- 5;",
          "    u8 a <- p.bytes[1][2][3];",
          "    u8 b <- p.inner.header[4][3];",
          "    u8 c <- packets[1].header[4][3];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([
      [
        6,
        "too many subscripts on 'p.header': it is a scalar 'u8', so it allows at most 1",
      ],
      [
        7,
        "too many subscripts on 'p.bytes': it is a 1-dimensional 'u8' array, so it allows at most 2",
      ],
      [
        8,
        "too many subscripts on 'p.inner.header': it is a scalar 'u8', so it allows at most 1",
      ],
      [
        9,
        "too many subscripts on 'packets[1].header': it is a scalar 'u8', so it allows at most 1",
      ],
    ]);
  });

  it("allows a field one subscript per dimension plus one bit index", () => {
    expect(
      e0856(
        [
          ...types,
          "void f() {",
          "    bool a <- p.header[4];",
          "    u8 b <- p.header[0, 4];",
          "    bool c <- p.bytes[1][2];",
          "    bool d <- p.cells[1][2][3];",
          "    bool e <- packets[1].inner.header[7];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});

describe("BitAccessAnalyzer -- bool takes no bit index (E0856, #2354)", () => {
  const e0856 = (source: string) =>
    errors(source)
      .filter((e) => e.code === "E0856")
      .map((e) => [e.span.line, e.message, e.helpText]);

  it("rejects a bit index on a bool, on read and write", () => {
    expect(
      e0856(
        [
          "bool done;",
          "bool[4] ready;",
          "struct Flags { bool on; }",
          "Flags f;",
          "void g() {",
          "    bool a <- done[0];",
          "    done[1] <- true;",
          "    bool b <- ready[1][0];",
          "    f.on[0] <- true;",
          "}",
        ].join("\n"),
      ),
    ).toEqual([
      [
        6,
        "too many subscripts on 'done': it is a scalar 'bool', so it allows at most 0",
        "0 for the array dimensions and no bit index: 'done' is already a single bit (ADR-036/ADR-007).",
      ],
      [
        7,
        "too many subscripts on 'done': it is a scalar 'bool', so it allows at most 0",
        "0 for the array dimensions and no bit index: 'done' is already a single bit (ADR-036/ADR-007).",
      ],
      [
        8,
        "too many subscripts on 'ready': it is a 1-dimensional 'bool' array, so it allows at most 1",
        "1 for the array dimension and no bit index: 'ready[1]' is already a single bit (ADR-036/ADR-007).",
      ],
      [
        9,
        "too many subscripts on 'f.on': it is a scalar 'bool', so it allows at most 0",
        "0 for the array dimensions and no bit index: 'f.on' is already a single bit (ADR-036/ADR-007).",
      ],
    ]);
  });

  it("allows a bool array its element subscripts", () => {
    expect(
      e0856(
        [
          "bool[2][3] grid;",
          "void g() {",
          "    bool a <- grid[1][2];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});

describe("BitAccessAnalyzer -- E0856 help and bitmap fields (#1114 review)", () => {
  const e0856 = (source: string) =>
    errors(source)
      .filter((e) => e.code === "E0856")
      .map((e) => [e.span.line, e.message, e.helpText]);

  it("suggests the bit range on the element, keeping every dimension indexed", () => {
    expect(
      e0856(
        [
          "struct Packet { u8[4] bytes; u8[2][3] cells; }",
          "Packet p;",
          "void f() {",
          "    u8 a <- p.bytes[1][2][3];",
          "    u8 b <- p.cells[1][2][3][4];",
          "}",
        ].join("\n"),
      ).map(([line, , help]) => [line, help]),
    ).toEqual([
      [
        4,
        "1 for the array dimension plus one optional bit index (ADR-036/ADR-007). Indexing further indexes a value that is not an array. Did you mean the bit range 'p.bytes[1][start, width]'?",
      ],
      [
        5,
        "2 for the array dimensions plus one optional bit index (ADR-036/ADR-007). Indexing further indexes a value that is not an array. Did you mean the bit range 'p.cells[1][2][start, width]'?",
      ],
    ]);
  });

  it("measures a bitmap field by its declared width: a 1-bit field takes no bit index", () => {
    expect(
      e0856(
        [
          "bitmap8 Status { Ready, Mode[3], Rest[4] }",
          "Status s;",
          "void f() {",
          "    bool a <- s.Ready[0];",
          "    bool b <- s.Mode[1][0];",
          "    bool c <- s.Mode[1];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([
      [
        4,
        "too many subscripts on 's.Ready': it is a 1-bit field, so it allows at most 0",
        "0 for the array dimensions and no bit index: 's.Ready' is already a single bit (ADR-036/ADR-007).",
      ],
      [
        5,
        "too many subscripts on 's.Mode': it is a 3-bit field, so it allows at most 1",
        "0 for the array dimensions plus one optional bit index (ADR-036/ADR-007). Indexing further indexes a value that is not an array. Did you mean the bit range 's.Mode[start, width]'?",
      ],
    ]);
  });
});

// #1609 / ADR-046, ADR-030, ADR-014: E0925 -- a subscript written on a whole it
// has nothing to work on: a `cstring`, an opaque handle, a struct. One rule,
// three wordings, so `unsubscriptableWords`' alternation gets one test per arm
// and one control per arm: what stays legal of that arm must be asserted, or an
// analyzer that flagged every subscript would pass it. 2.3 used to lower each
// to `((x) & 0x1U)`, which is not C for a pointer or a struct at all.
describe("BitAccessAnalyzer (E0925, a subscript on a pointer whole)", () => {
  /** `port-api.h` as 1.2 and 1.3 read it: the opaque handle ADR-030 is a
   * typedef of a struct no header defines, and the typer says so from the
   * table, not from a test's say-so */
  const withPorts = (
    body: string[],
  ): {
    code: string;
    message: string;
    helpText?: string;
    span: { line: number; column: number };
  }[] => {
    const symbolTable = new SymbolTable();
    const tree = HeaderParser.parseC(
      [
        "typedef struct Port Port;",
        "Port *port_open(void);",
        "void port_close(Port *port);",
      ].join("\n"),
    ).syntax;
    symbolTable.addCSymbols(
      CResolver.resolve(tree!, "port-api.h", symbolTable).symbols,
    );
    const { syntax, context } = testAnalysisContextFor(body.join("\n"), {
      symbolTable,
      cppMode: false,
    });
    return new BitAccessAnalyzer(context)
      .analyze(syntax)
      .filter((e) => e.code === "E0925")
      .map((e) => ({
        code: e.code,
        message: e.message,
        helpText: e.helpText,
        span: e.span,
      }));
  };

  const e0925 = (source: string) =>
    errors(source)
      .filter((e) => e.code === "E0925")
      .map((e) => [e.span.line, e.span.column, e.message, e.helpText]);

  it("rejects a subscript on a cstring, both spellings, about its own rule", () => {
    const found = e0925(
      [
        "void f() {",
        '    cstring text <- "ready";',
        "    mut u32 v <- 0;",
        "    v <- (u32)text[1];",
        "    v <- text[0, 2];",
        "}",
      ].join("\n"),
    );
    expect(found).toEqual([
      [
        4,
        14,
        "Subscript 'text[1]' is not valid on a C string: it is the pointer, not its characters",
        "ADR-046, ADR-006: a cstring is const char*, and cnx has no pointer arithmetic. Copy it into a string<N>, which ADR-045 indexes, and take a substring of that.",
      ],
      [
        5,
        9,
        "Subscript 'text[0, 2]' is not valid on a C string: it is the pointer, not its characters",
        "ADR-046, ADR-006: a cstring is const char*, and cnx has no pointer arithmetic. Copy it into a string<N>, which ADR-045 indexes, and take a substring of that.",
      ],
    ]);
    // The control for this arm: an array of C strings keeps ADR-036's
    // element subscript, and a `u32`'s own bit index keeps lowering.
    expect(
      e0925(
        [
          'cstring[2] words <- ["a", "bb"];',
          "void f() {",
          "    cstring pick <- words[0];",
          "    mut u32 n <- 5;",
          "    n <- n[0];",
          "    u8[4] arr <- [0*];",
          "    bool b <- arr[0][1];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });

  it("rejects a subscript on an opaque handle (ADR-030)", () => {
    const found = withPorts([
      "void f() {",
      "    mut Port local <- port_open();",
      "    mut u8 bit <- 0;",
      "    bit <- local[0];",
      "}",
    ]);
    expect(found.map((e) => [e.span.line, e.span.column, e.message])).toEqual([
      [
        4,
        11,
        "Subscript 'local[0]' is not valid on the opaque handle 'Port': it is a pointer",
      ],
    ]);
    expect(found[0].helpText).toContain(
      "an opaque handle is a pointer, and cnx has no pointer arithmetic",
    );
    // The control for this arm: the handle whole passed to the C functions
    // that take it, and two handles compared, stay legal (ADR-030).
    expect(
      withPorts([
        "void f() {",
        "    mut Port local <- port_open();",
        "    mut Port other <- port_open();",
        "    port_close(local);",
        "    port_close(other);",
        "    bool same <- local = other;",
        "    if (same = true) {",
        "        port_close(other);",
        "    }",
        "}",
      ]),
    ).toEqual([]);
  });

  it("rejects a subscript on a struct whole, and on an array element's whole", () => {
    const found = e0925(
      [
        "struct Point { u8 x; }",
        "Point[2] box;",
        "void f() {",
        "    Point local <- { x: 1 };",
        "    mut u8 v <- 0;",
        "    v <- local[0];",
        "    v <- box[0][0];",
        "}",
      ].join("\n"),
    );
    expect(found.map(([, , message]) => message)).toEqual([
      "Subscript 'local[0]' is not valid on the struct 'Point': its members are named, not indexed",
      "Subscript 'box[0][0]' is not valid on the struct 'Point': its members are named, not indexed",
    ]);
    expect(found[0][3]).toContain(
      "a struct is read and written through its named fields",
    );
    // The control for this arm: an element of an array of structs then its
    // field (ADR-036/ADR-014), and a `u8`'s own bit index, stay silent.
    expect(
      e0925(
        [
          "struct Point { u8 x; }",
          "Point[2] box;",
          "void f() {",
          "    Point local <- { x: 1 };",
          "    mut u8 v <- 0;",
          "    v <- box[0].x;",
          "    v <- local.x;",
          "    v <- v[2];",
          "}",
        ].join("\n"),
      ),
    ).toEqual([]);
  });
});
