/**
 * ADR-044 (#2602), "An operation follows its operands' modifiers": 2.1
 * decides with each operation's behavior the bounds its exact value is
 * reduced into, from its operands' modifiers, and a compound assignment's
 * from its target and its value's operands, as `y <- y op b`.
 */
import { describe, expect, it } from "vitest";
import FileTyping from "../../../../../../cnx/TRANSPILE/1-Analyze/helpers/FileTyping";
import ExpressionNodes from "../../../../../../cnx/utils/ExpressionNodes";
import OverflowBounds from "../../../../../../cnx/utils/OverflowBounds";
import testAnalysisContextFor from "../testAnalysisContextFor";
import type IEvaluation from "../../../../../../cnx/types/IEvaluation";
import type IEvaluations from "../../../../../../cnx/types/IEvaluations";
import type IProgramSyntax from "../../../../../../cnx/types/syntax/IProgramSyntax";

/** Declarations every case reads: ADR-044's own places */
const PLACES = [
  "u8 NINE <- 9;",
  "mut wrap(0, 9) u8 digit <- 0;",
  "mut wrap(0, NINE) u8 other <- 0;",
  "mut wrap(10, 20) u8 circle <- 20;",
  "mut clamp(0, 100) u8 level <- 0;",
  "mut clamp(0, 9) u8 capped <- 0;",
  "mut wrap u8 bare <- 0;",
  "mut wrap u8 bareToo <- 0;",
].join("\n");

const evaluate = (
  body: string,
): { syntax: IProgramSyntax; evaluations: IEvaluations } => {
  const { syntax, undecidedContext } = testAnalysisContextFor(
    `${PLACES}\nvoid run(u8 k) {\n${body}\n}`,
    { cppMode: false },
  );
  return {
    syntax,
    evaluations: new FileTyping(syntax, undecidedContext).evaluations(),
  };
};

/** `behavior low..high`, or the behavior alone where no bounds apply */
const spelled = (evaluation: IEvaluation | undefined): string => {
  expect(evaluation).toBeDefined();
  const { overflow, overflowBounds } = evaluation!;
  if (overflowBounds === null) return `${overflow}`;
  const low = OverflowBounds.valueOf(overflowBounds.low);
  const high = OverflowBounds.valueOf(overflowBounds.high);
  return `${overflow} ${low}..${high}`;
};

/** The one operator node of `u8 r <- <expression>;` */
const operation = (expression: string): string => {
  const { syntax, evaluations } = evaluate(`    u8 r <- ${expression};`);
  const nodes = ExpressionNodes.ofProgram(syntax).filter(
    (node) => node.kind === "binary" && evaluations.of.get(node) !== undefined,
  );
  expect(nodes).toHaveLength(1);
  return spelled(evaluations.of.get(nodes[0]!));
};

/** The one compound assignment of `body` */
const compound = (body: string): string => {
  const { evaluations } = evaluate(body);
  const all = [...evaluations.compounds.values()];
  expect(all).toHaveLength(1);
  return spelled(all[0]);
};

describe("Evaluations -- an operation's bounds (ADR-044, #2602)", () => {
  it("reduces into one wrap's bounds when every counted operand carries them", () => {
    // A literal carries no modifier: `digit - 1` is digit's alone
    expect(operation("digit - 1")).toBe("wrap 0..9");
  });

  it("compares bounds by their settled values, not their spelling", () => {
    expect(operation("digit + other")).toBe("wrap 0..9");
  });

  it("saturates a bounded operand beside a plain one, a mix", () => {
    expect(operation("digit - k")).toBe("clamp");
  });

  it("saturates operands with different bounds", () => {
    expect(operation("digit + circle")).toBe("clamp");
  });

  it("saturates the same bounds under a clamp beside a wrap, a mix", () => {
    expect(operation("digit + capped")).toBe("clamp");
  });

  it("saturates a bounded wrap beside a bare one", () => {
    expect(operation("digit + bare")).toBe("clamp");
  });

  it("wraps at the type's limits when every counted operand is a bare wrap", () => {
    expect(operation("bare + bareToo")).toBe("wrap");
  });

  it("reduces into one clamp's bounds", () => {
    expect(operation("level + 1")).toBe("clamp 0..100");
  });

  it("reads a cast's own bounds as its operand's modifier", () => {
    expect(operation("(wrap(0, 9) u8)k + 1")).toBe("wrap 0..9");
  });

  // Pinned for #1754's stage 2, which moves a cast into the destination rule
  it("gives a cast's written modifier to the operation it encloses, in place of the operands' (#2732)", () => {
    expect(operation("(clamp u8)(bare - bareToo)")).toBe("clamp");
    expect(operation("(wrap(0, 9) u8)(level + k)")).toBe("wrap 0..9");
    // an arm of a ternary it encloses, beside a condition that is no value
    const { syntax, evaluations } = evaluate(
      "    u8 r <- (clamp u8)((k > 1) ? bare - bareToo : k);",
    );
    const arm = ExpressionNodes.ofProgram(syntax).filter(
      (node) => node.kind === "binary" && node.operators[0] === "-",
    );
    expect(arm).toHaveLength(1);
    expect(spelled(evaluations.of.get(arm[0]!))).toBe("clamp");
  });

  it("leaves an operation inside a bare cast its operands' modifier", () => {
    expect(operation("(u8)(bare - bareToo)")).toBe("wrap");
    // a cast is a leaf of the value an outer cast encloses
    expect(operation("(clamp u16)((u8)(bare - bareToo))")).toBe("wrap");
  });

  it("reduces nothing for a comparison or a bitwise operator", () => {
    const { syntax, evaluations } = evaluate(
      "    bool small <- digit < other;\n    u8 low <- digit & other;",
    );
    const bounds = ExpressionNodes.ofProgram(syntax)
      .filter((node) => node.kind === "binary")
      .map((node) => evaluations.of.get(node)?.overflowBounds);
    expect(bounds).toEqual([null, null]);
  });

  it("gives a negation's and a conditional's value no bounds of its own", () => {
    // As each drops its operand's behavior: the value is no bounded place,
    // so an operation over it does not reduce into its operand's bounds
    const { syntax, evaluations } = evaluate(
      "    i16 n <- -digit;\n    u8 t <- (k > 1) ? digit : other;",
    );
    const types = ExpressionNodes.ofProgram(syntax)
      .filter((node) => node.kind === "unary" || node.kind === "ternary")
      .map((node) => evaluations.of.get(node)?.type);
    expect(types.map((type) => type?.overflow)).toEqual([null, null]);
    expect(types.map((type) => type?.overflowBounds)).toEqual([null, null]);
  });
});

describe("Evaluations -- a compound assignment is the operation `y op b` (ADR-044)", () => {
  it("reduces into the target's bounds when the value adds no modifier", () => {
    expect(compound("    digit -<- 1;")).toBe("wrap 0..9");
  });

  it("saturates a mix, which the store then narrows (`circle +<- m`, #2602)", () => {
    expect(compound("    circle +<- k;")).toBe("clamp");
  });

  it("saturates a bare wrap target beside a plain operand, as `y <- y + k` (#2621)", () => {
    expect(compound("    bare +<- k;")).toBe("clamp");
  });

  it("wraps a bare wrap target beside a literal, which carries no modifier", () => {
    expect(compound("    bare +<- 10;")).toBe("wrap");
  });

  it("wraps a bare wrap target beside another bare wrap", () => {
    expect(compound("    bare +<- bareToo;")).toBe("wrap");
  });

  it("reduces nothing for a shift, whose store then narrows", () => {
    expect(compound("    digit <<<- k;")).toBe("wrap");
  });
});

/** The quotients 2.1 records as stored into a bounded output, by value */
const storedQuotients = (call: string): (bigint | string)[] => {
  const { evaluations } = evaluate(
    `    clamp(10, 20) u8 teen <- 15;\n    mut u8 plain <- 0;\n    bool failed <- ${call};\n    if (failed = true) {\n        plain <- 1;\n    }`,
  );
  return [...evaluations.quotients.values()].map((store) =>
    store.folded.kind === "value" ? store.folded.value : store.folded.kind,
  );
};

describe("Evaluations -- a safe division stores its quotient (ADR-044, ADR-051)", () => {
  it("records a quotient known at compile time stored into a bounded output", () => {
    expect(storedQuotients("safe_div(level, 250, 2, 0)")).toEqual([125n]);
    expect(storedQuotients("safe_mod(level, 250, 7, 0)")).toEqual([5n]);
  });

  it("records one its operands' shared bounds hold, which reduce it to itself", () => {
    expect(storedQuotients("safe_div(level, teen, 1, 0)")).toEqual([15n]);
  });

  it("leaves out one the shared bounds would reduce, which E0910 rejects", () => {
    expect(storedQuotients("safe_div(level, teen, teen, 0)")).toEqual([]);
  });

  it("leaves out a plain output, a run-time operand and a zero divisor", () => {
    expect(storedQuotients("safe_div(plain, 250, 2, 0)")).toEqual([]);
    expect(storedQuotients("safe_div(level, k, 2, 0)")).toEqual([]);
    expect(storedQuotients("safe_div(level, 250, 0, 0)")).toEqual([]);
  });
});
