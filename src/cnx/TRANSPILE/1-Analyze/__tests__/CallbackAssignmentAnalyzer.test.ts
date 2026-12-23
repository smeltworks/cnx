/**
 * Unit tests for CallbackAssignmentAnalyzer's register-parameter rule
 * (E0940, ADR-072): a register parameter takes an instance of its register
 * type, or a parameter of that type passed on. ADR-040's `ISR`, which takes
 * a `void()` function by its signature alone, is the one type-assignment
 * check's (#1498), tested with it.
 */
import { describe, it, expect } from "vitest";
import TranspileState from "../../TranspileState";
import CnxSourceParser from "../../../PARSE/2-Parse/CnxSourceParser";
import type ITargetDescription from "../../../types/ITargetDescription";
import CallbackAssignmentAnalyzer from "../CallbackAssignmentAnalyzer";
import settleSource from "./settleSource";
import testAnalysisContext from "./testAnalysisContext";
import TestResolvedTarget from "../../../types/__testUtils__/testResolvedTarget";

const REGISTERS = `
register GpioPort {
    0x00 rw u32 DR,
}
register Uart {
    0x00 rw u8 DATA,
}
GpioPort GPIO1(0x401B8000);
Uart UART0(0x40001000);
void setHigh(GpioPort port) {
    port.DR <- 1;
}
`;

function analyze(body: string) {
  return analyzeProgram(`${REGISTERS}\nvoid main() {\n${body}\n}\n`);
}

function analyzeProgram(source: string) {
  const state = new TranspileState();
  const program = settleSource(
    source,
    state,
    TestResolvedTarget.of(
      { pointer_bits: 32, int_bits: 32 } as ITargetDescription,
      { name: "cortex-m7" },
    ),
  );
  return new CallbackAssignmentAnalyzer(testAnalysisContext(state)).analyze(
    program,
  );
}

describe("CallbackAssignmentAnalyzer register parameters (E0940, ADR-072)", () => {
  it("accepts an instance of the parameter's register type", () => {
    expect(analyze("setHigh(GPIO1);")).toEqual([]);
  });

  it("rejects an instance of another register type", () => {
    const errors = analyze("setHigh(UART0);");
    expect(errors.map((e) => e.code)).toEqual(["E0940"]);
    expect(errors[0].message).toBe(
      "'UART0' is a register of type 'Uart'; parameter 'port' of function 'setHigh' takes a 'GpioPort'",
    );
  });

  it("rejects a value that is not a register", () => {
    const errors = analyze("setHigh(5);");
    expect(errors[0].message).toContain("'5' is not a register instance");
  });
});

describe("CallbackAssignmentAnalyzer with an empty program", () => {
  // The context always carries a program, so "absent" is unrepresentable.
  // What this checks is an empty one: a program that does not hold the file
  // is a caller error (#1668), refused rather than answered "nothing is
  // declared".
  it("refuses a program that does not hold the file", () => {
    const program = CnxSourceParser.parse("void t() { u32 a <- 1; }").program;
    expect(() =>
      new CallbackAssignmentAnalyzer(
        testAnalysisContext(new TranspileState()),
      ).analyze(program),
    ).toThrow("is a file of this program");
  });
});
