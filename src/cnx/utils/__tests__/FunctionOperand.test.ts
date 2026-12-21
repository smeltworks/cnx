import { describe, expect, it } from "vitest";
import FunctionOperand from "../FunctionOperand";
import testOperandType from "../../types/__testUtils__/testOperandType";
import type IOperandType from "../../types/IOperandType";

const callback: IOperandType = {
  ...testOperandType("handler"),
  callbackTypeName: "handler",
};
const pointer: IOperandType = {
  ...testOperandType("op_t"),
  functionPointer: true,
};
const callbacks: IOperandType = { ...callback, dimensions: [2] };
const number = testOperandType("u32");

describe("FunctionOperand (#1498, #2065)", () => {
  it.each([
    ["a cnx callback value", callback, true, true],
    ["a header's function pointer", pointer, true, true],
    ["an array of callbacks", callbacks, true, false],
    ["a number", number, false, false],
  ])("%s: function-typed %s, one function %s", (_what, t, typed, one) => {
    expect(FunctionOperand.isFunctionTyped(t)).toBe(typed);
    expect(FunctionOperand.isFunction(t)).toBe(one);
  });
});
