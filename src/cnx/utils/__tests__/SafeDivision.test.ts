/**
 * Unit tests for SafeDivision: the one ADR-051 call predicate 2.1, 2.2 and
 * 2.3 all ask (#1991).
 */
import { describe, it, expect } from "vitest";
import SafeDivision from "../SafeDivision";
import SafeDivisionName from "../SafeDivisionName";
import ExpressionShape from "../ExpressionShape";
import CnxSourceParser from "../../PARSE/2-Parse/CnxSourceParser";
import SyntaxLowering from "../../PARSE/2-Parse/SyntaxLowering";

const lowered = (exprSource: string) => {
  const { tree, parseErrors } = CnxSourceParser.parse(
    `void main() { u32 x <- ${exprSource}; }`,
  );
  expect(parseErrors).toEqual([]);
  const statement = tree
    .declaration()[0]
    .functionDeclaration()!
    .block()
    .statement()[0];
  return SyntaxLowering.expression(
    statement.variableDeclaration()!.expression()!,
  );
};

describe("SafeDivision", () => {
  it.each([
    ["safe_div(r, a, b, 0)", "safe_div", "div"],
    ["safe_mod(r, a, b, 0)", "safe_mod", "mod"],
  ])("recognizes %s", (source, name, operation) => {
    const call = SafeDivision.callOf(lowered(source));
    expect(call?.name).toBe(name);
    expect(call?.args).toHaveLength(4);
    expect(SafeDivisionName.operationOf(call!.name)).toBe(operation);
    expect(SafeDivision.outputVariableOf(call!.args)?.name).toBe("r");
  });

  // #2424: the numerator and default land in the output's type; the
  // divisor is a `/` divisor (ADR-044) and the output is written through
  it.each([
    [0, false],
    [1, true],
    [2, false],
    [3, true],
  ])("argument %i lands in the output's type: %s", (index, lands) => {
    expect(SafeDivision.landsInOutput(index)).toBe(lands);
  });

  it("names the numerator, and the numerator and divisor it divides", () => {
    const args = SafeDivision.callOf(lowered("safe_div(r, a, b, 0)"))!.args;
    const named = (arg: (typeof args)[number] | undefined) =>
      arg === undefined ? null : ExpressionShape.simpleIdentifier(arg);

    expect(named(SafeDivision.numeratorOf(args))).toBe("a");
    expect(SafeDivision.operandsOf(args).map(named)).toEqual(["a", "b"]);
  });

  // #2739: ADR-051's order is named once, for any argument type: 2.1 holds
  // expressions and 2.3 holds planned arguments
  it("names the four arguments by position, whatever their type", () => {
    expect(SafeDivision.argumentsOf(["out", "num", "div", "def"])).toEqual({
      output: "out",
      numerator: "num",
      divisor: "div",
      defaultValue: "def",
    });
    const args = SafeDivision.callOf(lowered("safe_mod(r, a, b, 0)"))!.args;
    expect(SafeDivision.argumentsOf(args)?.output).toBe(args[0]);
  });

  it.each([[[]], [["r", "a"]], [["r", "a", "b", "0", "1"]]])(
    "names no arguments for a call that passes %j, which is E0884",
    (args) => {
      expect(SafeDivision.argumentsOf(args)).toBeNull();
    },
  );

  it("gives the output's expression with its name when it is a variable", () => {
    const args = SafeDivision.callOf(lowered("safe_div(r, a, b, 0)"))!.args;
    const output = SafeDivision.outputVariableOf(args);
    expect(output?.name).toBe("r");
    expect(output?.expression).toBe(args[0]);
  });

  it.each(["safe_div(1, a, b, 0)", "safe_div(r + 1, a, b, 0)", "safe_div()"])(
    "has no output variable in %s, which is E0885 or E0884",
    (source) => {
      const args = SafeDivision.callOf(lowered(source))!.args;
      expect(SafeDivision.outputVariableOf(args)).toBeNull();
    },
  );

  it("keeps a wrong argument count a safe-division call, for E0884 to report", () => {
    expect(SafeDivision.callOf(lowered("safe_div(r, a)"))?.args).toHaveLength(
      2,
    );
  });

  it.each([
    "foo(r, a, b, 0)",
    "safe_div",
    "this.safe_div(r, a, b, 0)",
    "safe_div(r, a, b, 0).x",
    "toString(r, a, b, 0)",
  ])("is not a safe-division call: %s", (source) => {
    expect(SafeDivision.callOf(lowered(source))).toBeNull();
  });
});
