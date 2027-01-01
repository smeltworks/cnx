/**
 * ADR-029: a function whose C type differs from its place's only in how a
 * number is spelled is of the place's type, and 2.1 records the function cnx
 * writes in the place's type to call it (`FunctionForwarding`). What no such
 * function can stand in for stays E0879.
 *
 * Every case runs against a real, declared and resolved program on stm32f4,
 * where arm-none-eabi-gcc makes `uint32_t` an `unsigned long` and `int32_t`
 * a `long`; `tests/adr-029/callback-same-number-*` assert the C end to end.
 */
import { describe, expect, it } from "vitest";

import TypeAssignmentAnalyzer from "../../../../../cnx/TRANSPILE/1-Analyze/TypeAssignmentAnalyzer";
import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import type THeaderMacro from "../../../../../cnx/types/THeaderMacro";
import headerTable from "./headerTable";
import testAnalysisContextFor from "./testAnalysisContextFor";

const ARM = {
  uint32_t: "long unsigned int",
  int32_t: "long int",
  uint8_t: "unsigned char",
};

const CLOCK_H = [
  "unsigned int clock32(void);",
  "unsigned long millis(void);",
  "int signedClock(void);",
  "unsigned short shortClock(void);",
  "void onCount(int count, const char *label);",
  "void onFill(unsigned int *out);",
  "void onTwo(int count, int more);",
  "extern unsigned int (*hook)(void);",
  "typedef void (*receive_fn)(int count);",
  "void onReceive(receive_fn handler);",
  "void onInline(unsigned int (*source)(void));",
  "unsigned int format(unsigned int first, ...);",
  "typedef unsigned long (*format_fn)(unsigned long first, ...);",
  "void onFormat(format_fn handler);",
  "void nested(unsigned int code, void (**slots)(void));",
  "typedef void (*nested_fn)(unsigned long code, void (**slots)(void));",
  "void onNested(nested_fn handler);",
  "void fixed(uint32_t code);",
  "typedef void (*fixed_fn)(unsigned long code);",
  "void onFixed(fixed_fn handler);",
  "typedef void (*each_fn)(int value, void (*done)(int total));",
  "void onEach(each_fn each);",
  "typedef void (*done_fn)(void);",
  "typedef void (*each_done_fn)(int value, done_fn done);",
  "void onEachDone(each_done_fn each);",
  "unsigned int pick(void);",
  "unsigned int pick(int which);",
  "unsigned long pickLong(void);",
  "unsigned long pickLong(int which);",
  "unsigned int pickUnread(int which);",
  "unsigned int pickUnread(__typeof__(int) which, int more);",
];

const PREAMBLE = [
  "#pragma target stm32f4",
  "u32 tickSource() { return 0; }",
  "void countSink(i32 count, cstring label) { }",
  "void fillSink(mut u32 out) { out <- 1; }",
  "void received(i32 count) { }",
  "u32 now() { return 1; }",
  "void doneSink(i32 total) { }",
  "void eachSink(i32 value, doneSink done) { }",
  "void eachDoneSink(i32 value, done_fn done) { }",
  "struct T { tickSource tick; countSink count; fillSink fill; }",
];

/** The analyzer's errors as it reports them, and each function it forwards */
const reported = (
  body: string[],
  cppMode: boolean,
  macros?: Record<string, THeaderMacro>,
) => {
  const { syntax, context } = testAnalysisContextFor(
    [...PREAMBLE, ...body].join("\n"),
    {
      symbolTable: headerTable("c", CLOCK_H.join("\n")),
      integerTypes: ARM,
      cppMode,
      macros,
    },
  );
  const analyzer = new TypeAssignmentAnalyzer(context);
  const found = analyzer.analyze(syntax, ValuePositions.of(syntax, context));
  return { found, forwarded: [...analyzer.forwardedFunctions().values()] };
};

const analyzed = (body: string[], cppMode: boolean) => {
  const { found, forwarded } = reported(body, cppMode);
  return { errors: found.map((e) => `${e.code} ${e.message}`), forwarded };
};

const runAsC = (body: string[]) => analyzed(body, false);

const runAsCpp = (body: string[]) => analyzed(body, true);

describe("TypeAssignmentAnalyzer, a function whose C type spells a number another way", () => {
  it("takes a C function that returns the same number, through a function of the place's type", () => {
    expect(runAsC(["T t <- { tick: clock32 };"])).toEqual({
      errors: [],
      forwarded: [
        {
          name: "cnx_forward_clock32_as_unsigned_long",
          callee: "clock32",
          result: "uint32_t",
          returnsValue: true,
          resultCast: "uint32_t",
          parameters: [],
        },
      ],
    });
  });

  // NEGATIVE CONTROL -- `unsigned long` is what `uint32_t` is here
  it("writes no function for one whose C type is the place's own", () => {
    expect(runAsC(["T t <- { tick: millis };"])).toEqual({
      errors: [],
      forwarded: [],
    });
    expect(runAsC(["void f() { onInline(clock32); }"])).toEqual({
      errors: [],
      forwarded: [],
    });
  });

  it("passes each parameter on, cast only where C tells its type apart", () => {
    expect(runAsC(["T t <- { count: onCount };"]).forwarded).toEqual([
      {
        name: "cnx_forward_onCount_as_long",
        callee: "onCount",
        result: "void",
        returnsValue: false,
        resultCast: null,
        parameters: [
          {
            name: "cnx_parameter_1",
            declaration: "const int32_t cnx_parameter_1",
            castTo: "int",
          },
          {
            name: "cnx_parameter_2",
            declaration: "const char* cnx_parameter_2",
            castTo: null,
          },
        ],
      },
    ]);
  });

  it("takes a cnx function where C takes a pointer to a function, a typedef's or one written inline", () => {
    expect(runAsC(["void f() { onReceive(received); }"])).toEqual({
      errors: [],
      forwarded: [
        {
          name: "cnx_forward_received_as_int",
          callee: "received",
          result: "void",
          returnsValue: false,
          resultCast: null,
          parameters: [
            {
              name: "cnx_parameter_1",
              declaration: "int cnx_parameter_1",
              castTo: "int32_t",
            },
          ],
        },
      ],
    });
    expect(runAsC(["void f() { onInline(now); }"]).forwarded).toEqual([
      {
        name: "cnx_forward_now_as_unsigned_int",
        callee: "now",
        result: "unsigned int",
        returnsValue: true,
        resultCast: "unsigned int",
        parameters: [],
      },
    ]);
  });

  // NEGATIVE CONTROL for the pointer to a function that is rejected below:
  // this one is spelled as the place spells it, so it is passed on as it is
  it("passes on a pointer to a function that both spell alike", () => {
    expect(runAsC(["void f() { onEachDone(eachDoneSink); }"])).toEqual({
      errors: [],
      forwarded: [
        expect.objectContaining({
          callee: "eachDoneSink",
          parameters: [
            expect.objectContaining({ castTo: "int32_t" }),
            {
              name: "cnx_parameter_2",
              declaration: "done_fn cnx_parameter_2",
              castTo: null,
            },
          ],
        }),
      ],
    });
  });

  it("takes a C function where C takes a pointer to another spelling", () => {
    expect(runAsC(["void f() { onInline(millis); }"]).forwarded).toEqual([
      expect.objectContaining({
        callee: "millis",
        name: "cnx_forward_millis_as_unsigned_int",
      }),
    ]);
    expect(runAsC(["void f() { onFixed(fixed); }"]).forwarded).toEqual([]);
  });

  it("records each landing of one function", () => {
    const { errors, forwarded } = runAsC([
      "T first <- { tick: clock32 };",
      "void f() {",
      "    tickSource held <- clock32;",
      "    first.tick <- global.clock32;",
      "}",
    ]);

    expect(errors).toEqual([]);
    expect(forwarded.map((each) => each.callee)).toEqual([
      "clock32",
      "clock32",
      "clock32",
    ]);
  });

  it.each([
    [
      "a number of another sign",
      "T t <- { tick: signedClock };",
      "E0879 Function 'signedClock' signature does not match callback type 'tickSource'",
    ],
    [
      "a number of another width",
      "T t <- { tick: shortClock };",
      "E0879 Function 'shortClock' signature does not match callback type 'tickSource'",
    ],
    [
      "a number behind a pointer, which is not passed by value",
      "T t <- { fill: onFill };",
      "E0879 Function 'onFill' signature does not match callback type 'fillSink'",
    ],
    [
      "another number of parameters",
      "T t <- { count: onTwo };",
      "E0879 Function 'onTwo' signature does not match callback type 'countSink'",
    ],
    [
      "a variable of a function type, which names no function to call",
      "T t <- { tick: hook };",
      "E0879 Value 'hook' of type 'unsigned int (*)(void)' does not match callback type 'tickSource'",
    ],
    [
      "a function that takes any number of arguments, which none can pass on",
      "void f() { onFormat(format); }",
      "E0879 Function 'format' signature does not match callback type 'format_fn'",
    ],
    [
      "a parameter cnx finds no one place for a name in",
      "void f() { onNested(nested); }",
      "E0879 Function 'nested' signature does not match callback type 'nested_fn'",
    ],
    [
      "a part that is no number and that cnx cannot tell to be the place's, a pointer to a function spelled another way",
      "void f() { onEach(eachSink); }",
      "E0879 Function 'eachSink' signature does not match callback type 'each_fn'",
    ],
  ])("still rejects %s", (_case, body, error) => {
    expect(runAsC([body])).toEqual({ errors: [error], forwarded: [] });
  });

  it("writes no function for a name a C++ run's overloads share", () => {
    // The place's type picks the overload ([over.over]), and no overload of
    // `pick` is of it: cnx names no one function to call
    expect(runAsCpp(["T t <- { tick: pick };"])).toEqual({
      errors: [
        "E0879 Function 'pick' signature does not match callback type 'tickSource'",
      ],
      forwarded: [],
    });
    // NEGATIVE CONTROL -- one overload of `pickLong` is of the place's type
    expect(runAsCpp(["T t <- { tick: pickLong };"])).toEqual({
      errors: [],
      forwarded: [],
    });
  });

  it("leaves a name undecided where one of its overloads has a type 2.1 does not read", () => {
    expect(runAsCpp(["T t <- { tick: pickUnread };"])).toEqual({
      errors: [],
      forwarded: [],
    });
  });

  it("writes one for the only function of a name in a C++ run", () => {
    expect(runAsCpp(["T t <- { tick: clock32 };"]).forwarded).toEqual([
      expect.objectContaining({ callee: "clock32" }),
    ]);
  });

  it("rejects a value of a callback type where C spells its number another way", () => {
    // `held` holds a pointer, and C converts no pointer to a function
    const { errors, forwarded } = runAsC([
      "void f() {",
      "    tickSource held <- millis;",
      "    onInline(held);",
      "}",
    ]);

    expect(errors).toEqual([
      "E0879 Value 'held' of type 'tickSource' does not match callback type 'unsigned int (*)(void)'",
    ]);
    expect(forwarded).toEqual([]);
  });

  describe("compared with a place that holds a function", () => {
    const compared = (comparison: string) =>
      runAsC([
        "bool f() {",
        "    T t <- { tick: millis };",
        `    return ${comparison};`,
        "}",
      ]);
    const CLOCK32 = expect.objectContaining({
      name: "cnx_forward_clock32_as_unsigned_long",
    });

    it.each([
      ["t.tick = clock32"],
      ["clock32 = t.tick"],
      ["t.tick != clock32"],
      ["(t.tick) = (clock32)"],
    ])("is written in %s as it is written into the place", (comparison) => {
      expect(compared(comparison)).toEqual({
        errors: [],
        forwarded: [CLOCK32],
      });
    });

    it("is written so in each arm of a ternary", () => {
      const { errors, forwarded } = runAsC([
        "bool f(bool early) {",
        "    T t <- { tick: millis };",
        "    return t.tick = ((early = true) ? clock32 : millis);",
        "}",
      ]);

      expect(errors).toEqual([]);
      expect(forwarded).toEqual([CLOCK32]);
    });

    it("writes the right one of two names as a value of the left one's type", () => {
      expect(compared("now = clock32")).toEqual({
        errors: [],
        forwarded: [CLOCK32],
      });
      expect(compared("clock32 = now")).toEqual({
        errors: [],
        forwarded: [
          expect.objectContaining({ name: "cnx_forward_now_as_unsigned_int" }),
        ],
      });
    });

    it("writes a C function beside another as a value of the left one's type", () => {
      expect(compared("clock32 = millis").forwarded).toEqual([
        expect.objectContaining({
          name: "cnx_forward_millis_as_unsigned_int",
        }),
      ]);
    });

    it("writes none beside a name a C++ run's overloads share, which is of no one function type", () => {
      expect(runAsCpp(["bool f() {", "    return pick = now;", "}"])).toEqual({
        errors: [],
        forwarded: [],
      });
    });

    describe("behind a ternary", () => {
      const beside = (comparison: string) =>
        runAsC([
          "bool f(bool early, T other) {",
          "    T t <- { tick: millis };",
          `    return ${comparison};`,
          "}",
        ]);

      it.each([
        ["((early = true) ? t.tick : other.tick) = clock32"],
        ["clock32 != ((early = true) ? t.tick : other.tick)"],
        ["((early = true) ? now : millis) = clock32"],
      ])("is written in %s as it is beside one arm", (comparison) => {
        expect(beside(comparison)).toEqual({
          errors: [],
          forwarded: [CLOCK32],
        });
      });

      it.each([
        [
          "((early = true) ? t.tick : other.tick) = signedClock",
          "E0879 Function 'signedClock' signature does not match callback type 'tickSource' of 't.tick', which it is compared with",
        ],
        [
          "countSink = ((early = true) ? t.tick : other.tick)",
          "E0879 Function 'countSink' signature does not match callback type 'tickSource' of 't.tick', which it is compared with",
        ],
        [
          "((early = true) ? t.tick : other.count) = millis",
          "E0879 Value 'other.count' of type 'countSink' does not match callback type 'tickSource' of 't.tick', which it is compared with",
        ],
        [
          "((early = true) ? now : countSink) = millis",
          "E0879 Function 'countSink' signature does not match function 'now', which it is compared with",
        ],
      ])("rejects %s, an arm of another function type", (comparison, error) => {
        expect(beside(comparison)).toEqual({ errors: [error], forwarded: [] });
      });

      // NEGATIVE CONTROL -- arms of one function type beside a function of it
      it("takes arms of one function type beside a function of that type", () => {
        expect(
          beside("((early = true) ? t.tick : other.tick) = millis"),
        ).toEqual({ errors: [], forwarded: [] });
      });
    });

    describe("with a number", () => {
      it.each([
        [
          "t.tick = 5",
          "E0978 Cannot compare '5' with 't.tick': a function is compared only with a function (ADR-029)",
        ],
        [
          "5 != t.tick",
          "E0978 Cannot compare '5' with 't.tick': a function is compared only with a function (ADR-029)",
        ],
        [
          "t.tick = true",
          "E0978 Cannot compare 'true' with 't.tick': a function is compared only with a function (ADR-029)",
        ],
        [
          "now = 5",
          "E0978 Cannot compare '5' with function 'now': a function is compared only with a function (ADR-029)",
        ],
        [
          "hook = 5",
          "E0978 Cannot compare '5' with 'hook': a function is compared only with a function (ADR-029)",
        ],
        [
          "t.tick = ((t.tick = millis) ? millis : 5)",
          "E0978 Cannot compare '5' with 't.tick': a function is compared only with a function (ADR-029)",
        ],
      ])("rejects %s", (comparison, error) => {
        expect(compared(comparison)).toEqual({
          errors: [error],
          forwarded: [],
        });
      });

      it("rejects a number a header's macro names, which 2.1 folds and does not type", () => {
        const { found } = reported(
          [
            "bool f() {",
            "    T t <- { tick: millis };",
            "    return t.tick = NONE;",
            "}",
          ],
          false,
          {
            NONE: {
              kind: "integer",
              valueByIntBits: new Map([
                [16, 0],
                [32, 0],
              ]),
            },
          },
        );

        expect(found.map((error) => `${error.code} ${error.message}`)).toEqual([
          "E0978 Cannot compare 'NONE' with 't.tick': a function is compared only with a function (ADR-029)",
        ]);
      });

      it("rejects one beside a name a C++ run's overloads share, about its own position", () => {
        const [error] = reported(
          ["bool f() {", "    return pick = 5;", "}"],
          true,
        ).found;

        expect(`${error.code} ${error.message}`).toBe(
          "E0978 Cannot compare '5' with function 'pick': a function is compared only with a function (ADR-029)",
        );
        expect(error.aboutItsPosition).toBe(true);
      });

      // NEGATIVE CONTROL -- ADR-046's null check is no number, and a call's
      // result is compared as the number it is
      it.each([["hook != C_NULL"], ["t.tick() = 5"], ["clock32() = 5"]])(
        "takes %s",
        (comparison) => {
          expect(compared(comparison)).toEqual({ errors: [], forwarded: [] });
        },
      );

      it("leaves an enum, a struct and a string to the rule each has beside what it is not", () => {
        const { errors } = runAsC([
          "enum Color { RED, GREEN }",
          "struct Point { u32 x; }",
          "bool f(T t, Point point, string<8> name) {",
          "    bool enumerated <- (t.tick = Color.RED);",
          "    bool whole <- (t.tick = point);",
          "    bool text <- (t.tick = name);",
          "    return enumerated && whole && text;",
          "}",
        ]);

        expect(errors).toEqual([]);
      });
    });

    describe("a name that is a callback type", () => {
      const beside = (comparison: string) =>
        runAsC([
          "u32 otherSource() { return 2; }",
          "struct Other { otherSource tick; }",
          "bool f(bool early, T t, Other other) {",
          `    return ${comparison};`,
          "}",
        ]);
      const NOMINAL =
        "E0880 Cannot compare 'otherSource' with 't.tick' (expected tickSource type, got otherSource type - nominal typing)";

      it.each([
        ["t.tick = otherSource"],
        ["otherSource != t.tick"],
        ["((early = true) ? other.tick : otherSource) = t.tick"],
        ["otherSource = ((early = true) ? other.tick : t.tick)"],
      ])(
        "is rejected in %s, beside a value of another callback type",
        (comparison) => {
          expect(beside(comparison)).toEqual({
            errors: [NOMINAL],
            forwarded: [],
          });
        },
      );

      it("is rejected once, however many arms are of another callback type", () => {
        expect(
          beside("otherSource = ((early = true) ? t.tick : t.tick)").errors,
        ).toEqual([NOMINAL]);
      });

      // NEGATIVE CONTROL -- two values can hold one plain function; a value
      // holds its own type's function and a plain one; two names are no
      // value's; and the name beside a value in its own operand is not
      // compared with it
      it.each([
        ["t.tick = other.tick"],
        ["t.tick = tickSource"],
        ["other.tick = otherSource"],
        ["t.tick = now"],
        ["tickSource = otherSource"],
        ["((early = true) ? t.tick : otherSource) = other.tick"],
      ])("takes %s", (comparison) => {
        expect(beside(comparison)).toEqual({ errors: [], forwarded: [] });
      });

      // NEGATIVE CONTROL -- a C function pointer is no callback type
      it("is taken beside a value of a C function-pointer type", () => {
        expect(beside("hook = tickSource").errors).toEqual([]);
      });

      it("is one mistake where its signature differs too", () => {
        expect(beside("t.tick = countSink").errors).toEqual([
          "E0879 Function 'countSink' signature does not match callback type 'tickSource' of 't.tick', which it is compared with",
        ]);
      });
    });

    // NEGATIVE CONTROL -- a function of the place's own C type is compared
    // as it is, and so are two names of one C type, and a value beside a
    // value
    it.each([
      ["t.tick = millis"],
      ["now = millis"],
      ["t.tick = t.tick"],
      ["t.tick = other.tick"],
    ])("writes no function for %s", (comparison) => {
      const { errors, forwarded } = runAsC([
        "bool f() {",
        "    T t <- { tick: millis };",
        "    T other <- { tick: millis };",
        `    return ${comparison};`,
        "}",
      ]);

      expect(errors).toEqual([]);
      expect(forwarded).toEqual([]);
    });

    it.each([
      [
        "t.tick = signedClock",
        "E0879 Function 'signedClock' signature does not match callback type 'tickSource' of 't.tick', which it is compared with",
      ],
      [
        "countSink != t.tick",
        "E0879 Function 'countSink' signature does not match callback type 'tickSource' of 't.tick', which it is compared with",
      ],
      [
        "t.tick = t.count",
        "E0879 Value 't.count' of type 'countSink' does not match callback type 'tickSource' of 't.tick', which it is compared with",
      ],
      [
        "now = signedClock",
        "E0879 Function 'signedClock' signature does not match function 'now', which it is compared with",
      ],
      [
        "t.tick = ((t.tick = millis) ? millis : shortClock)",
        "E0879 Function 'shortClock' signature does not match callback type 'tickSource' of 't.tick', which it is compared with",
      ],
    ])("rejects %s, of another function type", (comparison, error) => {
      expect(compared(comparison)).toEqual({ errors: [error], forwarded: [] });
    });

    it("rejects a value that holds a function of the same number under another C type", () => {
      // `hook` holds a pointer, and C converts no pointer to a function
      expect(compared("t.tick = hook").errors).toEqual([
        "E0879 Value 'hook' of type 'unsigned int (*)(void)' does not match callback type 'tickSource' of 't.tick', which it is compared with",
      ]);
    });

    it("is about the declaration of the callback type it is compared with, or the function", () => {
      const about = (comparison: string) => {
        const [error] = reported(
          [
            "bool f() {",
            "    T t <- { tick: millis };",
            `    return ${comparison};`,
            "}",
          ],
          false,
        ).found;
        return {
          line: error.declaredAt?.line,
          aboutItsPosition: error.aboutItsPosition,
        };
      };
      const lineOf = (declaration: string): number =>
        PREAMBLE.findIndex((line) => line.startsWith(declaration)) + 1;

      expect(about("t.tick = signedClock")).toEqual({
        line: lineOf("u32 tickSource()"),
        aboutItsPosition: undefined,
      });
      expect(about("now = signedClock")).toEqual({
        line: lineOf("u32 now()"),
        aboutItsPosition: undefined,
      });
      // A C type no typedef names has no declaration to be about
      expect(about("hook = signedClock")).toEqual({
        line: undefined,
        aboutItsPosition: true,
      });
      // A parenthesized name is the function it names
      expect(about("(now) = signedClock")).toEqual({
        line: lineOf("u32 now()"),
        aboutItsPosition: undefined,
      });
      // A C function is declared by its header
      expect(about("millis = signedClock")).toEqual({
        line: CLOCK_H.findIndex((line) => line.includes("millis(void)")) + 1,
        aboutItsPosition: undefined,
      });
      // E0978 and E0880 are about the same declaration as E0879
      expect(about("t.tick = 5")).toEqual({
        line: lineOf("u32 tickSource()"),
        aboutItsPosition: undefined,
      });
      const [nominal] = reported(
        [
          "u32 otherSource() { return 2; }",
          "struct Other { otherSource tick; }",
          "bool f(T t) {",
          "    return t.tick = otherSource;",
          "}",
        ],
        false,
      ).found;
      expect(nominal.code).toBe("E0880");
      expect(nominal.declaredAt?.line).toBe(lineOf("u32 tickSource()"));
    });

    it("words a parenthesized name as the function it names", () => {
      expect(compared("(now) = signedClock").errors).toEqual([
        "E0879 Function 'signedClock' signature does not match function 'now', which it is compared with",
      ]);
      expect(compared("(millis) = signedClock").errors).toEqual([
        "E0879 Function 'signedClock' signature does not match function 'millis', which it is compared with",
      ]);
    });

    it("writes none past the first pair of a level, which compares a bool", () => {
      expect(compared("t.tick = millis = true").forwarded).toEqual([]);
    });

    it("writes none beside a place that holds no function", () => {
      const { forwarded } = runAsC([
        "bool f() {",
        "    u32 count <- 1;",
        "    return count = clock32();",
        "}",
      ]);

      expect(forwarded).toEqual([]);
    });
  });
});
