/**
 * ADR-029: the C of a function cnx writes in the type a place takes, which
 * calls a function whose own C type spells a number another way.
 */
import { describe, expect, it } from "vitest";

import ForwardingFunctionText from "../ForwardingFunctionText";
import type IPlannedForwardingFunction from "../../../../../types/IPlannedForwardingFunction";

const C = { cppMode: false };
const CPP = { cppMode: true };

/** `unsigned long millis(void)` where the place takes a `uint32_t (*)(void)` */
const MILLIS: IPlannedForwardingFunction = {
  name: "cnx_forward_millis_as_unsigned_int",
  definedIn: "main.cnx",
  callee: "millis",
  result: "uint32_t",
  returnsValue: true,
  resultCast: "uint32_t",
  parameters: [],
  isShared: false,
};

/** `void received(int32_t count, const char *label)` where the place takes `int` */
const RECEIVED: IPlannedForwardingFunction = {
  name: "cnx_forward_received_as_int",
  definedIn: "main.cnx",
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
    {
      name: "cnx_parameter_2",
      declaration: "const char* cnx_parameter_2",
      castTo: null,
    },
  ],
  isShared: false,
};

describe("ForwardingFunctionText", () => {
  it("declares a function of no parameter with void", () => {
    expect(ForwardingFunctionText.declaration(MILLIS)).toBe(
      "static inline uint32_t cnx_forward_millis_as_unsigned_int(void);",
    );
  });

  it("declares each parameter as the place's list writes it", () => {
    expect(ForwardingFunctionText.declaration(RECEIVED)).toBe(
      "static inline void cnx_forward_received_as_int(int cnx_parameter_1, const char* cnx_parameter_2);",
    );
  });

  it("declares a result that is a pointer to a function around its own name", () => {
    expect(
      ForwardingFunctionText.declaration({
        ...MILLIS,
        result: "void (*)(char)",
      }),
    ).toBe(
      "static inline void (*cnx_forward_millis_as_unsigned_int(void))(char);",
    );
  });

  it("returns the call's value, cast to the number the place spells", () => {
    expect(ForwardingFunctionText.definition(MILLIS, C)).toEqual([
      "static inline uint32_t cnx_forward_millis_as_unsigned_int(void) {",
      "    return (uint32_t)millis();",
      "}",
    ]);
  });

  it("writes the cast as C++ does in a C++ run", () => {
    expect(ForwardingFunctionText.definition(MILLIS, CPP)[1]).toBe(
      "    return static_cast<uint32_t>(millis());",
    );
  });

  it("returns the call's value as it is where C tells no result apart", () => {
    expect(
      ForwardingFunctionText.definition({ ...MILLIS, resultCast: null }, C)[1],
    ).toBe("    return millis();");
  });

  it("passes each parameter on, cast only where C tells its type apart, and returns nothing for void", () => {
    expect(ForwardingFunctionText.definition(RECEIVED, C)).toEqual([
      "static inline void cnx_forward_received_as_int(int cnx_parameter_1, const char* cnx_parameter_2) {",
      "    received((int32_t)cnx_parameter_1, cnx_parameter_2);",
      "}",
    ]);
  });

  describe("one that more than one C of the run names", () => {
    const SHARED = { ...MILLIS, isShared: true };

    it("is declared and defined with external linkage, so that it has one address", () => {
      expect(ForwardingFunctionText.declaration(SHARED)).toBe(
        "uint32_t cnx_forward_millis_as_unsigned_int(void);",
      );
      expect(ForwardingFunctionText.definition(SHARED, C)).toEqual([
        "uint32_t cnx_forward_millis_as_unsigned_int(void) {",
        "    return (uint32_t)millis();",
        "}",
      ]);
    });

    it("is declared by its home's header, each under the one note that says why", () => {
      expect(ForwardingFunctionText.prototypeLines([MILLIS, RECEIVED])).toEqual(
        [
          "/* MISRA C:2012 Rule 8.4: declaration for the ADR-029 forwarding functions more than one file names (each has one definition, with external linkage, so that it has one address). */",
          "uint32_t cnx_forward_millis_as_unsigned_int(void);",
          "void cnx_forward_received_as_int(int cnx_parameter_1, const char* cnx_parameter_2);",
        ],
      );
    });

    // NEGATIVE CONTROL -- a header that declares none writes no note
    it("leaves a header that declares none as it is", () => {
      expect(ForwardingFunctionText.prototypeLines([])).toEqual([]);
    });
  });

  it("says why the function is there, in the house form of a compliance note", () => {
    expect(ForwardingFunctionText.NOTE).toMatch(
      /^\/\* MISRA C:2012 Rule 11\.1: .+ \(.+\)\. \*\/$/,
    );
  });
});
