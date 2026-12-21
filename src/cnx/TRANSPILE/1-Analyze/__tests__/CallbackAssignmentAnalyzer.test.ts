/**
 * Unit tests for CallbackAssignmentAnalyzer's register-parameter rule
 * (E0940, ADR-072): a register parameter takes an instance of its register
 * type, or a parameter of that type passed on. And ADR-040's `ISR`, which
 * takes a `void()` function by its signature alone.
 */
import { describe, it, expect } from "vitest";
import TranspileState from "../../TranspileState";
import type ITargetDescription from "../../../types/ITargetDescription";
import CallbackAssignmentAnalyzer from "../CallbackAssignmentAnalyzer";
import ValuePositions from "../helpers/ValuePositions";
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
  const context = testAnalysisContext(state);
  return new CallbackAssignmentAnalyzer(context).analyze(
    program,
    ValuePositions.of(program, context),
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

// ADR-040: any `void()` function is an ISR, a function that is a struct
// field's type among them; ADR-029's nominal rule is for a callback type a
// function names (#1498 review: E0880 rejected it)
describe("CallbackAssignmentAnalyzer ISR slots (ADR-040)", () => {
  const HANDLERS =
    "void tick() {\n}\nstruct Timer {\n    tick onTick;\n}\nu32 count() {\n    return 1;\n}\n";

  it("takes a void() function a struct's field has as its type", () => {
    expect(
      analyzeProgram(
        `${HANDLERS}void main() {\n    ISR handler <- tick;\n    handler();\n}\n`,
      ),
    ).toEqual([]);
  });

  it("still holds a function to the ISR's signature", () => {
    const errors = analyzeProgram(
      `${HANDLERS}void main() {\n    ISR handler <- count;\n    handler();\n}\n`,
    );
    expect(errors.map((e) => `${e.code} ${e.message}`)).toEqual([
      "E0879 Function 'count' signature does not match callback type 'ISR'",
    ]);
  });
});
