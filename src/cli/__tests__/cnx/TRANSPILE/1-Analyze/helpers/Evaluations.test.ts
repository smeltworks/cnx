/**
 * #1754: 2.1 decides once the type each operation runs at -- its evaluation
 * -- for every operator node, compound assignment and safe division, and
 * every later reader reads that decision. At today's rule the type is the
 * composite of the operands; Stage 2 puts the destination first, and the
 * tests marked below flip with it.
 */
import { describe, expect, it } from "vitest";
import Evaluations from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/Evaluations";
import ValuePositions from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import ExpressionNodes from "../../../../../../cnx/utils/ExpressionNodes";
import testAnalysisContextFor from "../testAnalysisContextFor";
import type IEvaluation from "../../../../../../cnx/types/IEvaluation";
import type IEvaluations from "../../../../../../cnx/types/IEvaluations";
import type IProgramSyntax from "../../../../../../cnx/types/syntax/IProgramSyntax";
import type TExpression from "../../../../../../cnx/types/syntax/TExpression";

/** The file's evaluations, decided from a context that carries none yet */
const evaluate = (
  source: string,
): { syntax: IProgramSyntax; evaluations: IEvaluations } => {
  const { syntax, undecidedContext } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return {
    syntax,
    evaluations: Evaluations.of(
      syntax,
      ValuePositions.of(syntax, undecidedContext),
      undecidedContext,
    ),
  };
};

/** The evaluation of the one node `matches` picks */
const evaluationOf = (
  source: string,
  matches: (node: TExpression) => boolean,
): IEvaluation => {
  const { syntax, evaluations } = evaluate(source);
  const nodes = ExpressionNodes.ofProgram(syntax).filter(matches);
  expect(nodes).toHaveLength(1);
  const evaluation = evaluations.of.get(nodes[0]!);
  expect(evaluation).toBeDefined();
  return evaluation!;
};

const atLevel =
  (level: string) =>
  (node: TExpression): boolean =>
    node.kind === "binary" && node.level === level;

const AT_DECLARATION = {
  kind: "destination",
  site: { kind: "declaration" },
};

// #1754: an operation's type carries the side effect of the one structural
// test, `OperandTyper.sideEffectOf`, not a second rule over its leaves' types
describe("Evaluations -- an operation's side effect", () => {
  const withCall = (body: string) =>
    `u8 get() {\n    return 1;\n}\nvoid t(u8 a) {\n${body}\n}\n`;

  it("has the side effect of a leaf that calls", () => {
    expect(
      evaluationOf(withCall("    u8 r <- a + get();"), atLevel("additive")).type
        ?.hasSideEffect,
    ).toBe(true);
  });

  it("CONTROL: has none over leaves that only read", () => {
    expect(
      evaluationOf(withCall("    u8 r <- a + a;"), atLevel("additive")).type
        ?.hasSideEffect,
    ).toBe(false);
  });
});

describe("Evaluations -- the type each operation runs at", () => {
  it("evaluates a + a over u8 operands at u8", () => {
    // Today's rule; Task 4 puts the destination first, and this reads u32
    const evaluation = evaluationOf(
      "void t(u8 a) {\n    u32 r <- a + a;\n}\n",
      atLevel("additive"),
    );
    expect(evaluation.type?.typeName).toBe("u8");
    expect(evaluation.origin).toMatchObject(AT_DECLARATION);
  });

  it("sizes each node on its own: in 100 + i * 10 the multiply is at u8", () => {
    const source = "void t(u8 i) {\n    u32 r <- 100 + i * 10;\n}\n";
    expect(evaluationOf(source, atLevel("multiplicative")).type?.typeName).toBe(
      "u8",
    );
    expect(evaluationOf(source, atLevel("additive")).type?.typeName).toBe("u8");
  });

  it("gives a cast's operand the cast's outer site", () => {
    // Task 7 makes a cast a destination of its own
    const evaluation = evaluationOf(
      "void t(u8 a) {\n    u32 r <- (u16)(a + a);\n}\n",
      atLevel("additive"),
    );
    expect(evaluation.origin).toMatchObject(AT_DECLARATION);
  });

  it("meets a comparison's operands, and types the comparison bool", () => {
    const source = "void t(u8 a) {\n    bool b <- (a + a) > 3;\n}\n";
    expect(evaluationOf(source, atLevel("additive")).origin).toEqual({
      kind: "meeting",
    });
    const comparison = evaluationOf(source, atLevel("relational"));
    expect(comparison.type?.typeName).toBe("bool");
    expect(comparison.origin).toMatchObject(AT_DECLARATION);
    expect(comparison.overflow).toBeNull();
  });

  it("stands an index's operation alone", () => {
    const evaluation = evaluationOf(
      "void t(u8[4] arr, u8 i) {\n    u8 x <- arr[i + 1];\n}\n",
      atLevel("additive"),
    );
    expect(evaluation.origin).toEqual({ kind: "standalone" });
  });

  it("gives a shift count's operation its shift's site, as today's walk places it", () => {
    // Task 8 stands a shift count alone
    const evaluation = evaluationOf(
      "void t(u32 v, u8 n) {\n    u32 r <- v << (n + 1);\n}\n",
      atLevel("additive"),
    );
    expect(evaluation.origin).toMatchObject(AT_DECLARATION);
  });

  it("gives a ternary's condition its ternary's site, as today's walk places it", () => {
    // Task 8 stands a condition alone
    const evaluation = evaluationOf(
      "void t(u8 a) {\n    u8 r <- (a > 3) ? a : 0;\n}\n",
      atLevel("relational"),
    );
    expect(evaluation.origin).toMatchObject(AT_DECLARATION);
  });

  it("saturates an operation that mixes a wrap operand with a clamp one", () => {
    const evaluation = evaluationOf(
      "void t(u8 c) {\n    wrap u8 w <- 250;\n    u8 r <- w + c;\n}\n",
      atLevel("additive"),
    );
    expect(evaluation.overflow).toBe("clamp");
  });

  it("wraps an operation whose every counted operand wraps", () => {
    const evaluation = evaluationOf(
      "void t() {\n    wrap u8 w <- 250;\n    wrap u8 v <- 9;\n    u8 r <- w + v + 1;\n}\n",
      atLevel("additive"),
    );
    expect(evaluation.overflow).toBe("wrap");
  });

  it("has no overflow behavior for an operation over literals alone", () => {
    const evaluation = evaluationOf(
      "void t() {\n    u8 r <- 1 + 2;\n}\n",
      atLevel("additive"),
    );
    expect(evaluation.overflow).toBeNull();
  });
});

describe("Evaluations -- a compound assignment's operation", () => {
  it("runs at the composite of its target and value, and saturates a mix", () => {
    // #2621: ADR-044 makes `w +<- c` the operation `w + c`, a mix of a wrap
    // target and a plain operand, which saturates
    const { evaluations } = evaluate(
      "void t(u8 c) {\n    mut wrap u8 w <- 250;\n    w +<- c;\n}\n",
    );
    const compounds = [...evaluations.compounds.values()];
    expect(compounds).toHaveLength(1);
    expect(compounds[0]?.type?.typeName).toBe("u8");
    expect(compounds[0]?.overflow).toBe("clamp");
    expect(compounds[0]?.origin).toMatchObject({
      kind: "destination",
      site: { kind: "assignment" },
    });
  });

  it("clamps when its target has no modifier", () => {
    const { evaluations } = evaluate(
      "void t(u8 c) {\n    mut u8 n <- 0;\n    n +<- c;\n}\n",
    );
    expect([...evaluations.compounds.values()][0]?.overflow).toBe("clamp");
  });

  it("keys no plain assignment", () => {
    const { evaluations } = evaluate(
      "void t(u8 c) {\n    mut u8 n <- 0;\n    n <- c;\n}\n",
    );
    expect(evaluations.compounds.size).toBe(0);
  });
});

describe("Evaluations -- a safe division", () => {
  it("divides at its output's type, with its operands' behavior", () => {
    const { evaluations } = evaluate(
      "void t() {\n    wrap u8 a <- 7;\n    wrap u8 b <- 2;\n    mut u16 out <- 0;\n    bool failed <- safe_div(out, a, b, 0);\n}\n",
    );
    const divisions = [...evaluations.divisions.values()];
    expect(divisions).toHaveLength(1);
    expect(divisions[0]?.type?.typeName).toBe("u16");
    expect(divisions[0]?.overflow).toBe("wrap");
  });

  it("divides at no type when its output is no variable", () => {
    // E0885 reports it, after the evaluations are decided
    const { evaluations } = evaluate(
      "void t(mut u8[2] arr) {\n    bool failed <- safe_div(arr[0], 7, 2, 0);\n}\n",
    );
    const divisions = [...evaluations.divisions.values()];
    expect(divisions).toHaveLength(1);
    expect(divisions[0]?.type).toBeNull();
  });
});

// #1754: 2.1 folds each constant once, and 2.2 and 2.3 read the fold. Until
// Stage 2 folds both at the evaluation's type there are two: an operation's
// own value at the widest signed type, which render writes for a chain, and
// each operand an operation checks with no context, as the divisor and
// negation rules read it.
describe("Evaluations -- constants", () => {
  /** The binary node at `level`, the one in the file */
  const binaryAt = (syntax: IProgramSyntax, level: string): TExpression => {
    const nodes = ExpressionNodes.ofProgram(syntax).filter(atLevel(level));
    expect(nodes).toHaveLength(1);
    return nodes[0]!;
  };

  it("stores 200 + 55 as the constant 255 on the node", () => {
    expect(
      evaluationOf("u8 r <- 200 + 55;\n", atLevel("additive")).constant,
    ).toMatchObject({ kind: "value", value: 255n });
  });

  it("folds an operation's constant at the widest signed type: 2147483647 + 1 is 2147483648", () => {
    expect(
      evaluationOf("i64 big <- 2147483647 + 1;\n", atLevel("additive"))
        .constant,
    ).toMatchObject({ kind: "value", value: 2147483648n });
  });

  it("CONTROL: an operation that reads a variable has no constant value", () => {
    expect(
      evaluationOf(
        "void t(u8 a) {\n    u8 r <- a + 1;\n}\n",
        atLevel("additive"),
      ).constant?.kind,
    ).not.toBe("value");
  });

  it("stores the value of a divisor, a negated operand and a compound value", () => {
    const { syntax, evaluations } = evaluate(
      "u32 K <- 6;\nmut i32 x <- 100;\nvoid t() {\n    x <- x / 4;\n    x <- -K;\n    x /<- 3;\n}\n",
    );
    const division = binaryAt(syntax, "multiplicative");
    expect(division.kind).toBe("binary");
    const divisor =
      division.kind === "binary" ? division.operands[1] : undefined;
    expect(evaluations.operands.get(divisor!)).toMatchObject({
      kind: "value",
      value: 4n,
    });
    const negation = ExpressionNodes.ofProgram(syntax).find(
      (node) => node.kind === "unary",
    );
    const negated = negation?.kind === "unary" ? negation.operand : undefined;
    expect(evaluations.operands.get(negated!)).toMatchObject({
      kind: "value",
      value: 6n,
    });
    const compound = [...evaluations.compounds.keys()][0];
    expect(evaluations.operands.get(compound!.value)).toMatchObject({
      kind: "value",
      value: 3n,
    });
  });

  // Flips in Task 9, which folds the divisor at the division's type
  it("folds an operand with no context: the divisor 65536 * 65536 overflows, though its own constant is 4294967296", () => {
    const { syntax, evaluations } = evaluate(
      "mut i64 x <- 100;\nvoid t() {\n    x <- x / (65536 * 65536);\n}\n",
    );
    const byOperator = (operator: string) =>
      ExpressionNodes.ofProgram(syntax).find(
        (node) => node.kind === "binary" && node.operators[0] === operator,
      );
    const division = byOperator("/")!;
    const product = byOperator("*");
    expect(evaluations.of.get(product!)?.constant).toMatchObject({
      kind: "value",
      value: 4294967296n,
    });
    const divisor =
      division.kind === "binary" ? division.operands[1] : undefined;
    expect(evaluations.operands.get(divisor!)?.kind).not.toBe("value");
  });
});
