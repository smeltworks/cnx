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
  "unsigned long chooseLong(void);",
  "unsigned long chooseLong(int which);",
  "unsigned int pickUnread(int which);",
  "unsigned int pickUnread(__typeof__(int) which, int more);",
  "unsigned long unread(__typeof__(int) which);",
];

/** The same names, in a header cnx reads as C++: it reads no function type */
const CLOCK_HPP = [
  "unsigned long one(void);",
  "unsigned long shared(void);",
  "unsigned long shared(int which);",
  "unsigned long twice(void);",
  "unsigned long twice(void);",
  "extern unsigned long (*pointed)(void);",
  "typedef unsigned long (*hook_t)(void);",
  "struct Holder { hook_t slot; };",
  "extern Holder holder;",
  "void registerHook(hook_t hook);",
  // The other half of a name CLOCK_SPLIT_H declares
  "unsigned long split(int which);",
  "unsigned long both(void);",
];

/** One overload of each name, in a header cnx reads as C; CLOCK_HPP has the other */
const CLOCK_SPLIT_H = [
  "unsigned long split(void);",
  // NEGATIVE CONTROL -- one parameter list in both headers is one function
  "unsigned long both(void);",
];

/** A run whose headers cnx read both ways: CLOCK_SPLIT_H as C, CLOCK_HPP as C++ */
const bothHeaders = () =>
  headerTable(
    "cpp",
    CLOCK_HPP.join("\n"),
    headerTable("c", CLOCK_SPLIT_H.join("\n")),
  );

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

/**
 * The analyzer's errors as it reports them, each function it forwards, and
 * each name it casts to pick one function of, with the type it is cast to
 */
const reportedWith = (
  body: string[],
  symbolTable: ReturnType<typeof headerTable>,
  cppMode: boolean,
  macros?: Record<string, THeaderMacro>,
) => {
  const { syntax, context } = testAnalysisContextFor(
    [...PREAMBLE, ...body].join("\n"),
    { symbolTable, integerTypes: ARM, cppMode, macros },
  );
  const analyzer = new TypeAssignmentAnalyzer(context);
  const found = analyzer.analyze(syntax, ValuePositions.of(syntax, context));
  return {
    found,
    forwarded: [...analyzer.decided().forwardedFunctions.values()],
    picked: [...analyzer.decided().pickedOverloads].map(
      ([leaf, pickedAs]) => `${leaf.written} as ${pickedAs}`,
    ),
  };
};

const reported = (
  body: string[],
  cppMode: boolean,
  macros?: Record<string, THeaderMacro>,
) => reportedWith(body, headerTable("c", CLOCK_H.join("\n")), cppMode, macros);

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

  describe("a name a C++ run's overloads share, behind a ternary", () => {
    const landing = (value: string) => {
      const { found, picked } = reportedWith(
        ["void f(bool early) {", `    T t <- { tick: ${value} };`, "}"],
        headerTable("c", CLOCK_H.join("\n")),
        true,
      );
      return { errors: found.map((e) => `${e.code} ${e.message}`), picked };
    };

    it("is cast to the place's type in each arm, which C++ picks none by", () => {
      expect(landing("(early = true) ? pickLong : now")).toEqual({
        errors: [],
        picked: ["pickLong as uint32_t (*)(void)"],
      });
      expect(landing("(early = true) ? chooseLong : (pickLong)")).toEqual({
        errors: [],
        picked: [
          "chooseLong as uint32_t (*)(void)",
          "pickLong as uint32_t (*)(void)",
        ],
      });
    });

    // NEGATIVE CONTROL -- C++ picks by the place a name lands in itself, and
    // an arm that names one function is picked by nothing
    it.each([["pickLong"], ["(pickLong)"], ["(early = true) ? millis : now"]])(
      "is not cast as %s",
      (value) => {
        expect(landing(value)).toEqual({ errors: [], picked: [] });
      },
    );

    it("is not cast in an arm that lands in no function type", () => {
      const { picked } = reportedWith(
        ["void f(bool early) {", "    u32 n <- (early = true) ? 1 : 2;", "}"],
        headerTable("c", CLOCK_H.join("\n")),
        true,
      );

      expect(picked).toEqual([]);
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

    describe("with a name a C++ run's overloads share", () => {
      /** Each error, and each name cast to the type that picks its function */
      const picking = (
        comparison: string,
        symbolTable = headerTable("c", CLOCK_H.join("\n")),
      ) => {
        const { found, forwarded, picked } = reportedWith(
          [
            "bool f(bool early, T other) {",
            "    T t <- { tick: millis };",
            `    return ${comparison};`,
            "}",
          ],
          symbolTable,
          true,
        );
        expect(forwarded).toEqual([]);
        return { errors: found.map((e) => `${e.code} ${e.message}`), picked };
      };
      const AS_TICK = "pickLong as uint32_t (*)(void)";

      it.each([
        ["t.tick = pickLong"],
        ["pickLong != t.tick"],
        ["(pickLong) = (t.tick)"],
        ["pickLong = ((early = true) ? t.tick : other.tick)"],
        ["((early = true) ? pickLong : now) = t.tick"],
        // A function of one type picks among them, whichever side names it
        ["pickLong = now"],
        ["now = pickLong"],
      ])(
        "casts it in %s to the type of what it is compared with",
        (comparison) => {
          expect(picking(comparison)).toEqual({
            errors: [],
            picked: [AS_TICK],
          });
        },
      );

      // No declaration names the type of a pointer a header declares by its
      // own declarator, so the cast is about its own position
      it("casts it to the type of a header's pointer that no typedef names", () => {
        expect(picking("hook = pick")).toEqual({
          errors: [],
          picked: ["pick as unsigned int (*)(void)"],
        });
      });

      it("casts each of two such names to the type of the one function beside them", () => {
        expect(
          picking("((early = true) ? pickLong : chooseLong) = now"),
        ).toEqual({
          errors: [],
          picked: [AS_TICK, "chooseLong as uint32_t (*)(void)"],
        });
      });

      it("casts one whose overloads have a type 2.1 does not read, which C++ then judges", () => {
        expect(picking("t.tick = pickUnread")).toEqual({
          errors: [],
          picked: ["pickUnread as uint32_t (*)(void)"],
        });
      });

      // NEGATIVE CONTROL -- one function is picked by nothing, a C function's
      // name or a cnx one's
      it.each([["t.tick = millis"], ["t.tick = now"], ["millis = now"]])(
        "casts nothing in %s",
        (comparison) => {
          expect(picking(comparison)).toEqual({ errors: [], picked: [] });
        },
      );

      it("rejects one none of whose overloads is of the type it is compared with", () => {
        expect(picking("pick = now")).toEqual({
          errors: [
            "E0879 Function 'pick' signature does not match function 'now', which it is compared with",
          ],
          picked: [],
        });
      });

      it("rejects one beside another, since neither has one type to pick by", () => {
        const { found, picked } = reportedWith(
          ["bool f() {", "    return pickLong = chooseLong;", "}"],
          headerTable("c", CLOCK_H.join("\n")),
          true,
        );

        expect(found.map((e) => `${e.code} ${e.message}`)).toEqual([
          "E0978 Cannot compare 'chooseLong' with 'pickLong': C++ overloads share the name 'chooseLong', and cnx reads no one function type of 'pickLong' that picks among them (ADR-029)",
        ]);
        expect(found[0].aboutItsPosition).toBe(true);
        expect(found[0].helpText).toBe(
          "Compare 'chooseLong' with a value of a callback type, or with a function of one signature: its type picks the function the name is.",
        );
        expect(picked).toEqual([]);
      });

      it("rejects one beside a function whose type 2.1 does not read", () => {
        expect(picking("pickLong = unread")).toEqual({
          errors: [
            "E0978 Cannot compare 'pickLong' with 'unread': C++ overloads share the name 'pickLong', and cnx reads no one function type of 'unread' that picks among them (ADR-029)",
          ],
          picked: [],
        });
      });

      it("rejects one beside what is no function and has no rule of its own there", () => {
        expect(picking("pickLong != C_NULL")).toEqual({
          errors: [
            "E0978 Cannot compare 'pickLong' with 'C_NULL': C++ overloads share the name 'pickLong', and cnx reads no one function type of 'C_NULL' that picks among them (ADR-029)",
          ],
          picked: [],
        });
      });

      // NEGATIVE CONTROL -- the number beside it is the one mistake
      it("leaves one beside a number to the number's error", () => {
        expect(picking("pickLong = 5").errors).toEqual([
          "E0978 Cannot compare '5' with function 'pickLong': a function is compared only with a function (ADR-029)",
        ]);
      });

      describe("declared by a header cnx reads as C++", () => {
        const inCpp = (comparison: string) =>
          picking(comparison, headerTable("cpp", CLOCK_HPP.join("\n")));

        it.each([["t.tick = shared"], ["shared != t.tick"]])(
          "casts it in %s, though it reads the type of no overload",
          (comparison) => {
            expect(inCpp(comparison)).toEqual({
              errors: [],
              picked: ["shared as uint32_t (*)(void)"],
            });
          },
        );

        // NEGATIVE CONTROL -- one function, one declared twice, and a
        // variable that points to one are no overload set
        it.each([["t.tick = one"], ["t.tick = twice"], ["t.tick = pointed"]])(
          "casts nothing in %s",
          (comparison) => {
            expect(inCpp(comparison)).toEqual({ errors: [], picked: [] });
          },
        );

        // #2944 review: the two halves were counted apart, one function each
        it.each([["t.tick = split"], ["split != t.tick"]])(
          "casts it in %s where a header read as C and one read as C++ each declare an overload",
          (comparison) => {
            expect(picking(comparison, bothHeaders())).toEqual({
              errors: [],
              picked: ["split as uint32_t (*)(void)"],
            });
          },
        );

        // NEGATIVE CONTROL -- one parameter list, declared in both headers
        it("casts nothing where both headers declare one function", () => {
          expect(picking("t.tick = both", bothHeaders())).toEqual({
            errors: [],
            picked: [],
          });
        });

        it("rejects it beside a function of that header, whose type it does not read", () => {
          expect(inCpp("one = shared")).toEqual({
            errors: [
              "E0978 Cannot compare 'shared' with 'one': C++ overloads share the name 'shared', and cnx reads no one function type of 'one' that picks among them (ADR-029)",
            ],
            picked: [],
          });
        });
      });
    });

    describe("with such a name in an arm of a ternary that lands in a place", () => {
      /** Each error, and each name cast, where `statement` lands a ternary */
      const landing = (
        statement: string,
        symbolTable = headerTable("c", CLOCK_H.join("\n")),
      ) => {
        const { found, picked } = reportedWith(
          [
            "tickSource f(bool early, mut T t) {",
            statement,
            "    return now;",
            "}",
          ],
          symbolTable,
          true,
        );
        return { errors: found.map((e) => `${e.code} ${e.message}`), picked };
      };
      const inCpp = (statement: string) =>
        landing(statement, headerTable("cpp", CLOCK_HPP.join("\n")));
      const unpicked = (verb: string, name: string) =>
        `E0978 Cannot ${verb} '${name}' from an arm of a ternary: C++ overloads share the name '${name}', and cnx reads no one function type of the place it lands in that picks among them (ADR-029)`;

      it("casts it to the function type of the place", () => {
        expect(
          landing("    t.tick <- (early = true) ? pickLong : now;"),
        ).toEqual({
          errors: [],
          picked: ["pickLong as uint32_t (*)(void)"],
        });
      });

      it("casts it where a header read as C and one read as C++ each declare an overload", () => {
        expect(
          landing("    t.tick <- (early = true) ? split : now;", bothHeaders()),
        ).toEqual({
          errors: [],
          picked: ["split as uint32_t (*)(void)"],
        });
      });

      // The arm E0879 rejects is that one mistake, and is cast to nothing
      it("leaves one none of whose overloads is of the place's type to E0879", () => {
        expect(landing("    t.tick <- (early = true) ? pick : now;")).toEqual({
          errors: [
            "E0879 Function 'pick' signature does not match callback type 'tickSource'",
          ],
          picked: [],
        });
      });

      // #2944 review: these were written as they are, and C++ rejected them
      it.each([
        ["    pointed <- (early = true) ? shared : one;", "assign"],
        ["    registerHook((early = true) ? shared : one);", "pass"],
        ["    holder.slot <- (early = true) ? shared : one;", "assign"],
      ])(
        "rejects it in %s, a place whose function type it does not read",
        (statement, verb) => {
          expect(inCpp(statement)).toEqual({
            errors: [unpicked(verb, "shared")],
            picked: [],
          });
        },
      );

      it("says what to write, about the arm's own position", () => {
        const { found } = reportedWith(
          [
            "void f(bool early) {",
            "    pointed <- (early = true) ? one : shared;",
            "}",
          ],
          headerTable("cpp", CLOCK_HPP.join("\n")),
          true,
        );

        expect(found).toHaveLength(1);
        expect(found[0].aboutItsPosition).toBe(true);
        expect(found[0].helpText).toBe(
          "Choose with an if statement, and assign 'shared' on its own: C++ picks the function by the place the name lands in.",
        );
      });

      it("rejects each arm that is one", () => {
        expect(
          inCpp("    pointed <- (early = true) ? shared : shared;").errors,
        ).toEqual([unpicked("assign", "shared"), unpicked("assign", "shared")]);
      });

      // NEGATIVE CONTROL -- C++ picks for a name that lands on its own, and
      // one function in an arm is picked by nothing
      it.each([
        ["    pointed <- shared;"],
        ["    holder.slot <- shared;"],
        ["    holder.slot <- one;"],
        ["    registerHook(shared);"],
        ["    pointed <- (early = true) ? one : twice;"],
        ["    holder.slot <- (early = true) ? one : twice;"],
      ])("takes %s as it is written", (statement) => {
        expect(inCpp(statement)).toEqual({ errors: [], picked: [] });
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
