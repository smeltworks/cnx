/**
 * ADR-016 (#2275): the file whose C holds an expression is the home of the
 * scope it stands in, where the run writes that scope from several files.
 */
import { describe, expect, it } from "vitest";

import HoldingFile from "../HoldingFile";
import type IProgram from "../../../types/IProgram";
import type TExpression from "../../../types/syntax/TExpression";

/** A program whose scope `Winch` has the path `Rig.Winch`, and that finds line 9 in it */
const program = {
  scopePathOf: (name: string): string => `Rig.${name}`,
  lexicalFrameAt: (_file: string, at: { line: number }) => ({
    scopePath: at.line === 9 ? "Rig.Winch" : "",
  }),
} as unknown as IProgram;

const at = (line: number): TExpression =>
  ({ span: { line, column: 0 } }) as unknown as TExpression;

describe("HoldingFile", () => {
  const homes = HoldingFile.homesByScopePath(
    new Map([["Winch", "/src/drum.cnx"]]),
    program,
  );

  it("keys each home by its scope's path", () => {
    expect([...homes]).toEqual([["Rig.Winch", "/src/drum.cnx"]]);
  });

  it("is the scope's home for an expression a later part of the scope holds", () => {
    expect(HoldingFile.of(at(9), "/src/brake.cnx", program, homes)).toBe(
      "/src/drum.cnx",
    );
  });

  // NEGATIVE CONTROL -- an expression outside such a scope stays in its file
  it("is the file that wrote any other expression", () => {
    expect(HoldingFile.of(at(3), "/src/brake.cnx", program, homes)).toBe(
      "/src/brake.cnx",
    );
  });
});
