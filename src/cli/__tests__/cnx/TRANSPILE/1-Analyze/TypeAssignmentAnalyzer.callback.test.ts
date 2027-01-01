import { describe, expect, it } from "vitest";

import TypeAssignmentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/TypeAssignmentAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import SymbolTable from "../../../../../cnx/PARSE/3-Declare/SymbolTable";
import HeaderParser from "../../../../../cnx/PARSE/2-Parse/HeaderParser";
import CResolver from "../../../../../cnx/PARSE/3-Declare/c/index";
import headerTable from "./headerTable";
import testAnalysisContextFor from "./testAnalysisContextFor";
import ESourceLanguage from "../../../../../cnx/utils/types/ESourceLanguage";
import TestSourceSpan from "../../../../../cnx/types/__testUtils__/testSourceSpan";

/**
 * ADR-029's callback typing, which the one type-assignment check decides for
 * every place a value lands (#1498): E0879, a function whose declared
 * signature does not match the function type of its place, and E0880, a
 * function that is itself a callback type standing in for another (nominal
 * typing). ADR-040's `ISR` takes a `void()` function by its signature alone.
 *
 * Every case runs against a real, declared and resolved program (#1668,
 * `testAnalysisContextFor`); `tests/adr-029/` asserts the rules end to end.
 * The walk cases assert "does not throw" over the places a function name can
 * land in and the shapes that are none.
 */
const build = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return new TypeAssignmentAnalyzer(context).analyze(
    syntax,
    ValuePositions.of(syntax, context),
  );
};

describe("TypeAssignmentAnalyzer, a function into a function type", () => {
  it("walks every slot and every construct without throwing", () => {
    // ADR-029's four slots plus the shapes that are NOT slots. The analyzer
    // walks each one; a crash here is the failure this catches, and it has
    // caught two -- an `ArgumentList` whose parent chain is not a call, and a
    // `for` header's declaration with no initializer.
    const source = [
      "struct P { u32 x; }",
      "void onDown(P p) { }",
      "struct H { onDown down; }",
      "void takesDown(onDown cb) { }",
      "void t() {",
      "    H h;",
      "    h.down <- onDown;", // slot 1: assignment
      "    onDown cb <- onDown;", // slot 2: declaration
      "    H init <- { down: onDown };", // slot 3: struct initializer field
      "    takesDown(onDown);", // slot 4: call argument
      "    for (u8 i <- 0; i < 2; i +<- 1) { }", // a for header, no initializer to type
      "    u8[2] arr <- [1, 2];", // an array initializer, not a struct one
      "    u8 v <- arr[0];", // a subscript, where no struct is expected
      "    h.down(h.down);", // a call THROUGH a value, which names no function
      "}",
    ].join("\n");
    expect(() => build(source)).not.toThrow();
  });

  it("types an inferred struct initializer from each establishing node", () => {
    // `StructInitializerType` is shared with #1277, so its walk is exercised
    // here rather than only through the callback rule: a declaration, a
    // return statement, a nested field, and an argument each establish a type
    // for a `{ ... }` that does not name one.
    const source = [
      "struct Inner { u32 v; }",
      "struct Outer { Inner inner; }",
      "void takes(Outer o) { }",
      "Outer make() {",
      "    return { inner: { v: 1 } };",
      "}",
      "void t() {",
      "    Outer a <- { inner: { v: 2 } };",
      "    takes({ inner: { v: 3 } });",
      "    a <- { inner: { v: 4 } };",
      "}",
    ].join("\n");
    expect(() => build(source)).not.toThrow();
  });
  describe("with a program behind it, the rules fire", () => {
    // ADR-029 compares DECLARED signatures. The types below differ only in the
    // one thing each case is about, so a rule that compared something else
    // would not report where these expect it to.
    const preamble = [
      "struct P { u32 x; }",
      "void onDown(P p) { }",
      "void matching(P p) { }",
      "void wrongConst(mut P p) { }",
      "struct H { onDown down; }",
      "void takesDown(onDown cb) { }",
    ].join("\n");

    it("reports E0879 when the declared signature differs, in each slot", () => {
      // One slot per line, so a dropped slot is a count change.
      const found = build(
        [
          preamble,
          "void t() {",
          "    H h;",
          "    h.down <- wrongConst;", // assignment target
          "    onDown cb <- wrongConst;", // declaration
          "    H init <- { down: wrongConst };", // struct-initializer field
          "    takesDown(wrongConst);", // call argument
          "    h <- { down: wrongConst };", // initializer typed by its target
          "}",
        ].join("\n"),
      );
      expect(found.map((e) => e.code)).toEqual([
        "E0879",
        "E0879",
        "E0879",
        "E0879",
        "E0879",
      ]);
      expect(found[0].message).toContain("does not match callback type");
      expect(found[0].span.column).toBeGreaterThan(0);
    });

    it("accepts a function whose declared signature matches exactly", () => {
      // The control for E0879: same shape, same slots, a matching signature.
      expect(
        build(
          [
            preamble,
            "void t() {",
            "    H h;",
            "    h.down <- matching;",
            "    onDown cb <- matching;",
            "    H init <- { down: matching };",
            "    takesDown(matching);",
            "    h <- { down: matching };",
            "}",
          ].join("\n"),
        ),
      ).toEqual([]);
    });

    it("resolves a callback type and a function declared in a scope", () => {
      // Both names are looked up from the scope the slot sits in (#1668:
      // Program's lexical frame), not from file scope
      const scoped = (value: string) =>
        build(
          [
            "struct P { u32 x; }",
            "scope Motor {",
            "    public void onStop(P p) { }",
            "    void matchingStop(P p) { }",
            "    void wrongStop(mut P p) { }",
            `    public void f() { onStop cb <- ${value}; }`,
            "}",
          ].join("\n"),
        ).map((e) => e.code);
      expect(scoped("wrongStop")).toEqual(["E0879"]);
      expect(scoped("matchingStop")).toEqual([]);
    });

    it("reports E0880 for a function that is itself a field type", () => {
      // Nominal typing: `other` is `G`'s field type, so it is its own callback
      // type and cannot stand in for `onDown` even with a matching signature.
      const found = build(
        [
          preamble,
          "void other(P p) { }",
          "struct G { other cb; }",
          "void t() {",
          "    H h;",
          "    h.down <- other;",
          "}",
        ].join("\n"),
      );
      expect(found.map((e) => e.code)).toEqual(["E0880"]);
      expect(found[0].message).toContain("nominal typing");
    });

    it("names a `this.` target as the variable it is (#1991)", () => {
      const found = build(
        [
          preamble,
          "void other(P p) { }",
          "struct G { other cb; }",
          "scope S {",
          "    onDown handler;",
          "    void t() { this.handler <- other; }",
          "}",
        ].join("\n"),
      );
      expect(found.map((e) => e.code)).toEqual(["E0880"]);
      expect(found[0].message).toContain("callback variable 'this.handler'");
    });

    it("accepts a matching function that is NOT a field type", () => {
      // The control for E0880, and the reason it is a separate rule from
      // E0879: `matching` has the identical signature to `other` above.
      expect(
        build(
          [
            preamble,
            "void t() {",
            "    H h;",
            "    h.down <- matching;",
            "}",
          ].join("\n"),
        ),
      ).toEqual([]);
    });

    it("stays silent where the slot's type is not a function", () => {
      expect(
        build(
          [
            preamble,
            "void t() {",
            "    u8 plain <- 1;",
            "    plain <- 2;",
            "}",
          ].join("\n"),
        ),
      ).toEqual([]);
    });
  });
});

/**
 * #1619: a function a C header declares is held to the slot's signature by C
 * type identity under the header compiler, which names the C type of each
 * `<stdint.h>` name (`__UINT32_TYPE__`).
 */
describe("TypeAssignmentAnalyzer, a function a C header declares into a callback type", () => {
  const ARM = {
    uint32_t: "long unsigned int",
    uint16_t: "short unsigned int",
    uint8_t: "unsigned char",
    size_t: "unsigned int",
  };
  const X86_64 = { uint32_t: "unsigned int", uint8_t: "unsigned char" };

  /**
   * `clock.h`, read as 1.2 and 1.3 read a header: a function's type is its
   * parameter list as written (#2786)
   */
  const CLOCK_H = [
    "unsigned long millis(void);",
    "uint64_t wideClock(void);",
    "long unsigned int spelled(void);",
    "unsigned int clock32(void);",
    "uint32_t stdintClock(void);",
    "void onByteVariadic(uint8_t b, ...);",
    "void onByte(uint8_t b);",
    "void onBytePtr(uint8_t *b);",
    "typedef unsigned long tick_t;",
    "tick_t typedefClock(void);",
    "typedef uint8_t *U8Ref;",
    "typedef uint32_t (*clock_fn)(void);",
    "void onByteRef(U8Ref b);",
    "void onClockFn(clock_fn t);",
    "void onClockPtr(uint32_t (*t)(void));",
    "void onClockValue(uint32_t t);",
    "void onGrid44(const uint8_t g[4][4]);",
    "void onGrid48(const uint8_t g[4][8]);",
    "void onGridMacro(const uint8_t g[4][WIDTH]);",
    "void onGridFlat(const uint8_t g[16]);",
    "size_t sizeClock(void);",
    "time_t timeClock(void);",
    "void onVolatileByte(volatile uint8_t *b);",
    "typedef const uint8_t CByte;",
    "void onCBytes(CByte *b);",
    "void onMutBytes(uint8_t *b);",
    "unsigned char unsignedByte(void);",
    "char plainChar(void);",
    "signed char signedChar(void);",
    "unsigned short unsignedShort(void);",
    "_Bool cBool(void);",
    "void legacySink();",
    "uint16_t legacyCount();",
    "typedef uint8_t mac_t[6];",
    "void onMacs(const mac_t m[4]);",
    "typedef uint8_t quad_t[4];",
    "void onQuads(const quad_t m[4]);",
    "uint32_t (*clockSource(void))(void);",
    "uint32_t (*clockSourceAt(uint8_t hour))(void);",
    "uint32_t unreadClock(__typeof__(int) hour);",
  ];

  const run = (
    value: string,
    integerTypes: Record<string, string>,
    cppMode: boolean,
    headerTypedefs: Record<string, string> = {},
  ): string[] => {
    const symbolTable = new SymbolTable();
    const typedefs = Object.entries(headerTypedefs).map(
      ([name, type]) => `typedef ${type} ${name};`,
    );
    const tree = HeaderParser.parseC(
      [...typedefs, ...CLOCK_H].join("\n"),
    ).syntax;
    symbolTable.addCSymbols(
      CResolver.resolve(tree!, "clock.h", symbolTable).symbols,
    );
    const { syntax, context } = testAnalysisContextFor(
      [
        "u32 tickSource() { return 0; }",
        "void byteSink(u8 b) { (void) b; }",
        "void byteOut(mut u8 b) { b <- 1; }",
        "u8 byteSource() { return 0; }",
        "u16 halfSource() { return 0; }",
        "bool flagSource() { return false; }",
        "void tickSink(tickSource t) { u32 n <- t(); }",
        "void gridSink(u8[4][4] g) { u8 b <- g[0][0]; }",
        "void rowSink(u8[4] r) { u8 b <- r[0]; }",
        "struct T { tickSource tick; byteSink sink; byteOut out; byteSource byte; halfSource half; flagSource flag; tickSink sinkTick; gridSink grid; rowSink row; }",
        `T t <- { ${value} };`,
      ].join("\n"),
      { symbolTable, integerTypes, cppMode },
    );
    return new TypeAssignmentAnalyzer(context)
      .analyze(syntax, ValuePositions.of(syntax, context))
      .map((e) => `${e.code} ${e.message}`);
  };

  it("accepts unsigned long where uint32_t is unsigned long", () => {
    expect(run("tick: millis", ARM, false)).toEqual([]);
    expect(run("tick: spelled", ARM, false)).toEqual([]);
    expect(run("tick: stdintClock", ARM, false)).toEqual([]);
  });

  // ADR-029: the same 32 unsigned bits are one number in cnx, which writes a
  // function of the callback's type to call it
  // (`TypeAssignmentAnalyzer.forwarding.test.ts`)
  it("accepts unsigned int there too, which is 32 unsigned bits as well", () => {
    expect(run("tick: clock32", ARM, false)).toEqual([]);
  });

  it("follows the compiler, not the spelling, on another target", () => {
    expect(run("tick: clock32", X86_64, false)).toEqual([]);
    expect(run("tick: millis", X86_64, false)).toEqual([
      "E0879 Function 'millis' signature does not match callback type 'tickSource'",
    ]);
  });

  it("rejects a variadic function, though its named parameters match", () => {
    expect(run("sink: onByteVariadic", ARM, false)).toEqual([
      "E0879 Function 'onByteVariadic' signature does not match callback type 'byteSink'",
    ]);
  });

  it("compares a parameter as the callback typedef writes it", () => {
    expect(run("sink: onByte", ARM, false)).toEqual([]);
    expect(run("out: onBytePtr", ARM, false)).toEqual([]);
    expect(run("sink: onBytePtr", ARM, false)).toEqual([
      "E0879 Function 'onBytePtr' signature does not match callback type 'byteSink'",
    ]);
    expect(run("out: onByte", ARM, false)).toEqual([
      "E0879 Function 'onByte' signature does not match callback type 'byteOut'",
    ]);
  });

  it("names the function through global. as well as bare", () => {
    expect(run("tick: global.millis", ARM, false)).toEqual([]);
    expect(run("tick: global.wideClock", ARM, false)).toEqual([
      "E0879 Function 'global.wideClock' signature does not match callback type 'tickSource'",
    ]);
  });

  it("takes a <stdint.h> name's type from the compiler, not from a header typedef of it", () => {
    // avr-libc: `typedef unsigned int uint64_t __attribute__((__mode__(__DI__)))`
    // and `uint32_t` with `__SI__`, `unsigned int` both without the attribute
    const avrStdint = { uint32_t: "unsigned int", uint64_t: "unsigned int" };
    const avr = {
      uint32_t: "long unsigned int",
      uint64_t: "long long unsigned int",
    };
    expect(run("tick: wideClock", avr, false, avrStdint)).toEqual([
      "E0879 Function 'wideClock' signature does not match callback type 'tickSource'",
    ]);
    expect(run("tick: stdintClock", avr, false, avrStdint)).toEqual([]);
  });

  it("follows a header typedef to the type it names", () => {
    expect(run("tick: typedefClock", ARM, false)).toEqual([]);
    expect(run("tick: typedefClock", X86_64, false)).toEqual([
      "E0879 Function 'typedefClock' signature does not match callback type 'tickSource'",
    ]);
  });

  it("keeps char, signed char and unsigned char three types", () => {
    expect(run("byte: unsignedByte", ARM, false)).toEqual([]);
    expect(run("byte: plainChar", ARM, false)).toEqual([
      "E0879 Function 'plainChar' signature does not match callback type 'byteSource'",
    ]);
    expect(run("byte: signedChar", ARM, false)).toEqual([
      "E0879 Function 'signedChar' signature does not match callback type 'byteSource'",
    ]);
  });

  it("matches short and bool by their C spellings", () => {
    expect(run("half: unsignedShort", ARM, false)).toEqual([]);
    expect(run("half: millis", ARM, false)).toEqual([
      "E0879 Function 'millis' signature does not match callback type 'halfSource'",
    ]);
    expect(run("flag: cBool", ARM, false)).toEqual([]);
  });

  it("counts a pointer typedef's own *", () => {
    expect(run("out: onByteRef", ARM, false)).toEqual([]);
    expect(run("sink: onByteRef", ARM, false)).toEqual([
      "E0879 Function 'onByteRef' signature does not match callback type 'byteSink'",
    ]);
  });

  it("leaves a function-pointer parameter undecided, not mismatched", () => {
    expect(run("sinkTick: onClockFn", ARM, false)).toEqual([]);
    expect(run("sinkTick: onClockPtr", ARM, false)).toEqual([]);
    expect(run("sinkTick: onClockValue", ARM, false)).toEqual([
      "E0879 Function 'onClockValue' signature does not match callback type 'tickSink'",
    ]);
  });

  it("holds an array's inner dimensions to the slot's", () => {
    expect(run("grid: onGrid44", ARM, false)).toEqual([]);
    expect(run("grid: onGridMacro", ARM, false)).toEqual([]);
    expect(run("grid: onGrid48", ARM, false)).toEqual([
      "E0879 Function 'onGrid48' signature does not match callback type 'gridSink'",
    ]);
    expect(run("grid: onGridFlat", ARM, false)).toEqual([
      "E0879 Function 'onGridFlat' signature does not match callback type 'gridSink'",
    ]);
  });

  it("decides a system typedef the compiler names, and leaves one it does not", () => {
    expect(run("tick: sizeClock", ARM, false)).toEqual([
      "E0879 Function 'sizeClock' signature does not match callback type 'tickSource'",
    ]);
    expect(run("tick: timeClock", ARM, false)).toEqual([]);
  });

  it("holds a volatile pointee and a typedef's const to the slot", () => {
    expect(run("out: onVolatileByte", ARM, false)).toEqual([
      "E0879 Function 'onVolatileByte' signature does not match callback type 'byteOut'",
    ]);
    expect(run("row: onCBytes", ARM, false)).toEqual([]);
    expect(run("row: onMutBytes", ARM, false)).toEqual([
      "E0879 Function 'onMutBytes' signature does not match callback type 'rowSink'",
    ]);
  });

  it("takes a mut scalar as a reference in C++", () => {
    expect(run("out: onBytePtr", ARM, true)).toEqual([
      "E0879 Function 'onBytePtr' signature does not match callback type 'byteOut'",
    ]);
  });

  it("leaves an unprototyped C function's parameters open, not its return type", () => {
    expect(run("sink: legacySink", ARM, false)).toEqual([]);
    expect(run("tick: legacyCount", ARM, false)).toEqual([
      "E0879 Function 'legacyCount' signature does not match callback type 'tickSource'",
    ]);
  });

  it("reads C++'s `f()` as `f(void)`", () => {
    expect(run("sink: legacySink", ARM, true)).toEqual([
      "E0879 Function 'legacySink' signature does not match callback type 'byteSink'",
    ]);
  });

  // `const mac_t m[4]` is `const uint8_t (*)[6]` where the slot's is `(*)[4]`
  it("counts an array typedef's own dimensions, after the parameter's", () => {
    expect(run("grid: onMacs", ARM, false)).toEqual([
      "E0879 Function 'onMacs' signature does not match callback type 'gridSink'",
    ]);
    expect(run("grid: onQuads", ARM, false)).toEqual([]);
  });

  it("leaves a result that is a pointer to a function open, not the parameters (#2294)", () => {
    expect(run("tick: clockSource", ARM, false)).toEqual([]);
    expect(run("tick: clockSourceAt", ARM, false)).toEqual([
      "E0879 Function 'clockSourceAt' signature does not match callback type 'tickSource'",
    ]);
  });

  it("leaves a function open whose parameter list the parser could not read", () => {
    expect(run("tick: unreadClock", ARM, false)).toEqual([]);
  });
});

// ADR-040: any `void()` function is an ISR, a function that is a struct
// field's type among them; ADR-029's nominal rule is for a callback type a
// function names (#1498 review: E0880 rejected it)
describe("TypeAssignmentAnalyzer, a function into an ISR (ADR-040)", () => {
  const HANDLERS =
    "void tick() {\n}\nstruct Timer {\n    tick onTick;\n}\nu32 count() {\n    return 1;\n}\n";

  it("takes a void() function a struct's field has as its type", () => {
    expect(
      build(
        `${HANDLERS}void main() {\n    ISR handler <- tick;\n    handler();\n}\n`,
      ),
    ).toEqual([]);
  });

  it("still holds a function to the ISR's signature", () => {
    const errors = build(
      `${HANDLERS}void main() {\n    ISR handler <- count;\n    handler();\n}\n`,
    );
    expect(errors.map((e) => `${e.code} ${e.message}`)).toEqual([
      "E0879 Function 'count' signature does not match callback type 'ISR'",
    ]);
  });

  it("names a value of the ISR type by that type, as any C function pointer by its own", () => {
    const errors = build(
      `${HANDLERS}void main() {\n    ISR handler <- tick;\n    count fromHandler <- handler;\n}\n`,
    );
    expect(errors.map((e) => `${e.code} ${e.message}`)).toEqual([
      "E0879 Value 'handler' of type 'ISR' does not match callback type 'count'",
    ]);
  });
});

describe("TypeAssignmentAnalyzer, what E0880 says of each place", () => {
  // One message per place a value lands, in source order: a return, a
  // declaration, a field assigned and built, an argument, a list's element,
  // an element assigned, a type an array field has, a field's value, a
  // variable assigned and a cast's operand. A number is no function at all.
  it("names the place as its author wrote it", () => {
    const found = build(
      [
        "struct P { u32 x; }",
        "void onDown(P p) {}",
        "void other(P p) {}",
        "void listed(P p) {}",
        "struct G { other cb; listed[2] many; }",
        "struct H { onDown down; }",
        "void takesDown(onDown cb) {}",
        "onDown give() {",
        "    return other;",
        "}",
        "void t() {",
        "    onDown declared <- other;",
        "    mut H h;",
        "    h.down <- other;",
        "    H built <- { down: other };",
        "    takesDown(other);",
        "    onDown[2] list <- [onDown, other];",
        "    mut onDown[2] slots <- [onDown, onDown];",
        "    slots[0] <- other;",
        "    onDown fromListed <- listed;",
        "    G g <- { cb: other, many: [listed, listed] };",
        "    onDown fromField <- g.cb;",
        "    mut onDown bare <- onDown;",
        "    bare <- other;",
        "    onDown viaCast <- (onDown)other;",
        "    onDown fromNumber <- 5;",
        "}",
      ].join("\n"),
    );
    const nominal = "(expected onDown type, got other type - nominal typing)";
    // A cast's operand is judged in a step of its own; read them as written
    const inSourceOrder = [...found].sort(
      (one, other) =>
        one.span.line - other.span.line || one.span.column - other.span.column,
    );
    expect(inSourceOrder.map((e) => `${e.code} ${e.message}`)).toEqual([
      `E0880 Cannot return 'other' from function 'give' ${nominal}`,
      `E0880 Cannot assign 'other' to callback variable 'declared' ${nominal}`,
      `E0880 Cannot assign 'other' to callback field 'down' ${nominal}`,
      `E0880 Cannot assign 'other' to callback field 'down' ${nominal}`,
      `E0880 Cannot pass 'other' as parameter 'cb' of function 'takesDown' ${nominal}`,
      `E0880 Cannot assign 'other' to callback variable 'list' ${nominal}`,
      `E0880 Cannot assign 'other' to callback 'slots[0]' ${nominal}`,
      "E0880 Cannot assign 'listed' to callback variable 'fromListed' (expected onDown type, got listed type - nominal typing)",
      `E0880 Cannot assign 'g.cb' to callback variable 'fromField' ${nominal}`,
      `E0880 Cannot assign 'other' to callback variable 'bare' ${nominal}`,
      `E0880 Cannot cast 'other' to callback type 'onDown' ${nominal}`,
      "E0978 Cannot assign '5' to onDown: a place of a function type takes only a function (ADR-029)",
    ]);
  });
});

/**
 * A place of a C function-pointer type, and a value of one, as a C header
 * declares them: held to its function type by C type identity
 */
describe("TypeAssignmentAnalyzer, a C function-pointer type", () => {
  const OPS_H = [
    "typedef uint32_t (*op_fn)(uint32_t);",
    "typedef uint32_t (*clock_fn)(void);",
    "extern op_fn g_typed;",
    "extern uint32_t (*g_inline)(uint32_t);",
    "extern clock_fn g_clock;",
  ].join("\n");

  const withOps = (body: string) => {
    const symbolTable = new SymbolTable();
    const tree = HeaderParser.parseC(OPS_H).syntax;
    symbolTable.addCSymbols(
      CResolver.resolve(tree!, "ops.h", symbolTable).symbols,
    );
    const { syntax, context } = testAnalysisContextFor(
      [
        "u32 none() { return 7; }",
        "u32 thrice(u32 v) { return v * 3; }",
        "u8 byteSource() { return 0; }",
        "void t() {",
        body,
        "}",
      ].join("\n"),
      { symbolTable, cppMode: false },
    );
    return new TypeAssignmentAnalyzer(context).analyze(
      syntax,
      ValuePositions.of(syntax, context),
    );
  };

  it("holds a function to a typedef's type, about the typedef", () => {
    expect(withOps("    g_typed <- thrice;")).toEqual([]);
    const found = withOps("    g_typed <- none;");
    expect(found.map((e) => e.message)).toEqual([
      "Function 'none' signature does not match callback type 'op_fn'",
    ]);
    expect(found[0].declaredAt?.sourcePath).toBe("ops.h");
  });

  it("holds a function to a type written inline, about its own position", () => {
    expect(withOps("    g_inline <- thrice;")).toEqual([]);
    const found = withOps("    g_inline <- none;");
    expect(found.map((e) => e.message)).toEqual([
      "Function 'none' signature does not match callback type 'uint32_t (*)(uint32_t)'",
    ]);
    expect(found[0].aboutItsPosition).toBe(true);
  });

  it("names a value of a C function-pointer type by that type", () => {
    expect(withOps("    none fine <- g_clock;")).toEqual([]);
    expect(
      withOps("    byteSource b <- g_clock;").map((e) => e.message),
    ).toEqual([
      "Value 'g_clock' of type 'clock_fn' does not match callback type 'byteSource'",
    ]);
  });
});

// A parameter 1.3 read as a pointer to a function, whose function's list the
// header reader did not record: C's to judge, as any C type cnx cannot read
// in a signature is (ADR-029)
describe("TypeAssignmentAnalyzer, a pointer to a function of an unread type", () => {
  it("leaves the function passed for it to C", () => {
    const symbolTable = new SymbolTable();
    symbolTable.addCSymbol({
      name: "with_unread",
      kind: "function",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "unread.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "void",
      parameterList: "VENDOR_RESULT (*make)(VENDOR_ARGS)",
      parameters: [
        {
          name: "make",
          type: "VENDOR_RESULT",
          isConst: false,
          isArray: false,
          isFunctionPointer: true,
        },
      ],
    });
    const { syntax, context } = testAnalysisContextFor(
      "u32 none() { return 7; }\nvoid t() {\n    with_unread(none);\n}",
      { symbolTable, cppMode: false },
    );
    expect(
      new TypeAssignmentAnalyzer(context).analyze(
        syntax,
        ValuePositions.of(syntax, context),
      ),
    ).toEqual([]);
  });
});

/**
 * ADR-046, #1609: a cnx function is written in the shape of the C typedef it
 * is wired to, except a `cstring` it takes and an array of them, which keep
 * the C type of their declaration. That type is compared with the typedef's,
 * so a type that is certainly another is E0879, naming the parameter. The
 * parameters beside it are compared by no rule here (#2549).
 */
describe("TypeAssignmentAnalyzer, a cstring parameter wired to a C function-pointer typedef (#1609)", () => {
  /** What is reported for a function `declared` so, given to `void (*)(taken)` */
  const wired = (declared: string, taken: string) => {
    const header = [
      "typedef const char *text_t;",
      "typedef const char letter_t;",
      "typedef char line_t[16];",
      "typedef const char *names_t[2];",
      `typedef void (*log_cb_t)(${taken});`,
      "void subscribe(log_cb_t handler);",
    ].join("\n");
    const { syntax, context } = testAnalysisContextFor(
      `${declared}\nvoid t() {\n    subscribe(onLog);\n}`,
      { symbolTable: headerTable("c", header), cppMode: false },
    );
    return new TypeAssignmentAnalyzer(context).analyze(
      syntax,
      ValuePositions.of(syntax, context),
    );
  };
  const messages = (declared: string, taken: string) =>
    wired(declared, taken).map((e) => `${e.code} ${e.message}`);
  const reads = (type: string) => `void onLog(${type} msg) { }`;

  const cString = ["a cstring", "const char*"] as const;
  const readOnlyArray = ["an array of cstring", "const char* const*"] as const;
  const mutArray = ["an array of cstring", "const char**"] as const;

  it.each([
    ["cstring", "const char *text"],
    ["mut cstring", "const char *text"],
    ["cstring", "const char *const text"],
    ["cstring", "const char text[16]"],
    ["cstring", "text_t text"],
    ["mut cstring", "const text_t text"],
    ["cstring", "letter_t *text"],
    ["cstring[2]", "const char *const *texts"],
    ["cstring[2]", "const char *const texts[2]"],
    ["cstring[2]", "const text_t *texts"],
    ["mut cstring[2]", "const char **texts"],
    ["mut cstring[2]", "const char *texts[2]"],
    ["mut cstring[2]", "text_t *texts"],
    // A typedef of an array is the pointer C adjusts the parameter to
    ["cstring", "const line_t text"],
    ["mut cstring[2]", "names_t texts"],
    ["cstring[2]", "const names_t texts"],
  ])("takes a %s where C passes %s", (declared, taken) => {
    expect(messages(reads(declared), taken)).toEqual([]);
  });

  it.each([
    ["cstring", cString, "char *text", "char*"],
    ["mut cstring", cString, "char *text", "char*"],
    ["cstring", cString, "char **texts", "char**"],
    ["cstring", cString, "int *count", "int*"],
    ["cstring", cString, "char text[4]", "char*"],
    ["cstring", cString, "char letter", "char"],
    ["cstring", cString, "const volatile char *text", "const volatile char*"],
    ["cstring", cString, "const unsigned char *text", "const unsigned char*"],
    ["cstring", cString, "const char (*rows)[8]", "const char (*)[8]"],
    ["cstring", cString, "const char *const *texts", "const char* const*"],
    ["cstring", cString, "void (*done)(void)", "void (*)(void)"],
    ["cstring[2]", readOnlyArray, "const char *text", "const char*"],
    ["cstring[2]", readOnlyArray, "const char **texts", "const char**"],
    ["mut cstring[2]", mutArray, "text_t text", "text_t"],
    ["mut cstring[2]", mutArray, "const char *const *t", "const char* const*"],
    ["cstring", cString, "line_t text", "line_t"],
    ["cstring[2]", readOnlyArray, "names_t texts", "names_t"],
  ])("reports a %s, %j, where C passes %s", (declared, own, taken, spelled) => {
    expect(messages(reads(declared), taken)).toEqual([
      `E0879 Function 'onLog' takes parameter 'msg' as ${own[0]}, which is ${own[1]}, ` +
        `and the place it is given to calls it as taking '${spelled}'`,
    ]);
  });

  it("leaves a type no header of the run declares to C", () => {
    expect(messages(reads("cstring"), "vendor_text_t text")).toEqual([]);
  });

  // ADR-045: the buffer a string or an array is returned through comes first
  it("compares the parameter after the buffer of a returned string", () => {
    const named = 'string<8> onLog(cstring msg) { return "a"; }';
    expect(messages(named, "char *out, const char *text")).toEqual([]);
    expect(messages(named, "char *out, char *text")).toEqual([
      "E0879 Function 'onLog' takes parameter 'msg' as a cstring, which is const char*, " +
        "and the place it is given to calls it as taking 'char*'",
    ]);
  });

  it("names the parameter that differs, and not one beside it", () => {
    const two = "void onLog(cstring first, cstring second) { }";
    const [found] = messages(two, "const char *first, char *second");
    expect(found).toContain("takes parameter 'second' as a cstring");
    // #2549: the wired signature is compared as 2.2 writes it, so a
    // parameter of another type beside the cstring is E0879 too
    expect(
      messages("void onLog(u32 count, cstring msg) { }", "char c, text_t t"),
    ).toEqual([
      "E0879 Function 'onLog' signature does not match callback type 'log_cb_t'",
    ]);
  });

  it("says what to declare, for a cstring and for an array of them", () => {
    expect(wired(reads("cstring"), "char *text")[0].helpText).toBe(
      "A cstring is const char*, `mut` or not (ADR-046): declare the C function pointer's parameter const char*.",
    );
    expect(wired(reads("cstring[2]"), "char **texts")[0].helpText).toBe(
      "An array of cstring is a pointer to its elements, which are const unless the parameter is `mut` (ADR-071): declare the C function pointer's parameter const char* const*.",
    );
  });

  // A place of a cnx callback type holds a function of the declaration's own
  // shape, so the message is the signature's
  it("leaves the place of a cnx callback type to its signature", () => {
    const { syntax, context } = testAnalysisContextFor(
      [
        "void onText(cstring msg) { }",
        "void onCount(u32 count) { }",
        "void t() {",
        "    onCount slot <- onText;",
        "}",
      ].join("\n"),
      { cppMode: false },
    );
    expect(
      new TypeAssignmentAnalyzer(context)
        .analyze(syntax, ValuePositions.of(syntax, context))
        .map((e) => e.message),
    ).toEqual([
      "Function 'onText' signature does not match callback type 'onCount'",
    ]);
  });
});
