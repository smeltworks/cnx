import { describe, expect, it } from "vitest";
import CompoundValue from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/CompoundValue";
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import ExpressionNodes from "../../../../../../cnx/utils/ExpressionNodes";
import testAnalysisContextFor from "../testAnalysisContextFor";
import type TExpression from "../../../../../../cnx/types/syntax/TExpression";

// ADR-024: `t op<- e` reaches 2.1 as `t <- t op e`. Only a diagnostic's
// wording asks which operation was written as a compound
const placed = (body: string) => {
  const { syntax, context } = testAnalysisContextFor(
    `void t(mut u32 x, u32 n) {\n${body}\n}`,
    { cppMode: false },
  );
  const sites = ValuePositions.of(syntax, context).sites;
  const binary = (
    written: string,
  ): Extract<TExpression, { kind: "binary" }> => {
    const node = ExpressionNodes.ofProgram(syntax).find(
      (expression) =>
        expression.kind === "binary" && expression.written === written,
    );
    if (node?.kind !== "binary") throw new Error(`no binary '${written}'`);
    return node;
  };
  return { sites, binary };
};

describe("CompoundValue", () => {
  it("words a compound's operation as its assignment, without the `;`", () => {
    const { sites, binary } = placed("    x <<<- n;");
    const level = binary("x << n");
    expect(CompoundValue.of(level, sites)?.operator).toBe("<<<-");
    expect(CompoundValue.writtenText(level, sites)).toBe("x <<<- n");
    expect(CompoundValue.writtenOperator(level, 0, sites)).toBe("<<<-");
  });

  it("words a for header's compound update the same way", () => {
    const { sites, binary } = placed(
      "    for (mut u32 i <- 0; i < n; i +<- 2) { }",
    );
    expect(CompoundValue.writtenText(binary("i + 2"), sites)).toBe("i +<- 2");
  });

  // NEGATIVE CONTROL: the same operation written out is no compound
  it("leaves an operation written out, and a later operator, as written", () => {
    const { sites, binary } = placed("    x <- x << n + 1;");
    const level = binary("x << n + 1");
    expect(CompoundValue.of(level, sites)).toBeNull();
    expect(CompoundValue.writtenText(level, sites)).toBe("x << n + 1");
    expect(CompoundValue.writtenOperator(level, 0, sites)).toBe("<<");
  });

  it("names only the first operator of a compound's operation as the compound's", () => {
    const { sites, binary } = placed("    x -<- n - 1;");
    const level = binary("x - (n - 1)");
    expect(CompoundValue.writtenOperator(level, 0, sites)).toBe("-<-");
    expect(CompoundValue.writtenOperator(level, 1, sites)).toBe("");
    // An operand of the operation is no compound's value
    expect(CompoundValue.writtenText(binary("n - 1"), sites)).toBe("n - 1");
    expect(CompoundValue.of(binary("n - 1"), sites)).toBeNull();
  });
});
