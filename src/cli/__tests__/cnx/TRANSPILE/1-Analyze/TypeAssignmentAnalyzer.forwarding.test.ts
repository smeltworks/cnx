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
  "struct T { tickSource tick; countSink count; fillSink fill; }",
];

const analyzed = (body: string[], cppMode: boolean) => {
  const { syntax, context } = testAnalysisContextFor(
    [...PREAMBLE, ...body].join("\n"),
    {
      symbolTable: headerTable("c", CLOCK_H.join("\n")),
      integerTypes: ARM,
      cppMode,
    },
  );
  const analyzer = new TypeAssignmentAnalyzer(context);
  const errors = analyzer
    .analyze(syntax, ValuePositions.of(syntax, context))
    .map((e) => `${e.code} ${e.message}`);
  return { errors, forwarded: [...analyzer.forwardedFunctions().values()] };
};

const runAsC = (body: string[]) => analyzed(body, false);

const runAsCpp = (body: string[]) => analyzed(body, true);

describe("TypeAssignmentAnalyzer, a function whose C type spells a number another way", () => {
  it("takes a C function that returns the same number, through a function of the place's type", () => {
    expect(runAsC(["T t <- { tick: clock32 };"])).toEqual({
      errors: [],
      forwarded: [
        {
          callee: "clock32",
          result: "uint32_t",
          returnsValue: true,
          resultCast: "uint32_t",
          parameters: [],
          numbers: ["unsigned long"],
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
        numbers: ["long"],
      },
    ]);
  });

  it("takes a cnx function where C takes a pointer to a function, a typedef's or one written inline", () => {
    expect(runAsC(["void f() { onReceive(received); }"])).toEqual({
      errors: [],
      forwarded: [
        {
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
          numbers: ["int"],
        },
      ],
    });
    expect(runAsC(["void f() { onInline(now); }"]).forwarded).toEqual([
      {
        callee: "now",
        result: "unsigned int",
        returnsValue: true,
        resultCast: "unsigned int",
        parameters: [],
        numbers: ["unsigned int"],
      },
    ]);
  });

  it("takes a C function where C takes a pointer to another spelling", () => {
    expect(runAsC(["void f() { onInline(millis); }"]).forwarded).toEqual([
      expect.objectContaining({ callee: "millis", numbers: ["unsigned int"] }),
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
});
