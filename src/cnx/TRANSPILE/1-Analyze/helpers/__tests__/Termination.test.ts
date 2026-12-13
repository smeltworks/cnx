import { describe, expect, it } from "vitest";
import CnxSourceParser from "../../../../PARSE/2-Parse/CnxSourceParser";
import ProgramLowering from "../../../../PARSE/2-Parse/ProgramLowering";
import type TStatement from "../../../../types/syntax/TStatement";
import Termination from "../Termination";

/** The statements of `u8 run(bool flag)`'s body, as 1.2 lowers them */
function bodyOf(body: string): readonly TStatement[] {
  const source = `u8 run(bool flag) {\n${body}\n}`;
  const program = ProgramLowering.program(
    CnxSourceParser.parse(source).tree,
    null,
  );
  const declaration = program.members[0].declaration;
  if (declaration.kind !== "function") throw new Error("not a function");
  return declaration.body.statements;
}

describe("Termination", () => {
  it.each([
    ["a return", "return 0;"],
    ["a block holding one", "{ u8 n <- 1; return n; }"],
    [
      "an if whose two arms return",
      "if (flag = true) { return 1; } else { return 2; }",
    ],
  ])("no path runs past %s", (_label, statement) => {
    expect(Termination.alwaysReturns(bodyOf(statement)[0])).toBe(true);
  });

  it.each([
    ["an if with no else", "if (flag = true) { return 1; }"],
    [
      "an if whose else runs on",
      "if (flag = true) { return 1; } else { u8 n <- 2; }",
    ],
    ["a loop that may not run", "while (flag = true) { return 1; }"],
    ["a declaration", "u8 n <- 1;"],
  ])("a path runs past %s", (_label, statement) => {
    expect(Termination.alwaysReturns(bodyOf(statement)[0])).toBe(false);
  });

  it("finds a return anywhere in a list of statements", () => {
    expect(Termination.anyReturns(bodyOf("u8 n <- 1;\nreturn n;"))).toBe(true);
    expect(Termination.anyReturns(bodyOf("u8 n <- 1;"))).toBe(false);
  });
});
