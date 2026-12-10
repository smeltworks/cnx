import { describe, expect, it } from "vitest";

import ValuePositions from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/ValuePositions";
import WholeBitmapOperations from "../../../../../cnx/TRANSPILE/1-Analyze/helpers/WholeBitmapOperations";
import testAnalysisContextFor from "./testAnalysisContextFor";

/**
 * ADR-034 (#2583): 2.1 decides once the type each whole-bitmap operation and
 * compound is computed in, and which of its operands are converted to it,
 * for the fold and the plan to read alike.
 */
const computedIn = (source: string) => {
  const { syntax, context } = testAnalysisContextFor(
    `bitmap8 Byte { LOW[4], HIGH[4] }\nbitmap16 Half { LOW[8], HIGH[8] }\n${source}`,
    { cppMode: false },
  );
  const positions = ValuePositions.of(syntax, context);
  const decided = WholeBitmapOperations.of(syntax, positions, context);
  return [...decided.computed]
    .map(([operation, computed]) => ({
      line:
        "operatorSpan" in operation
          ? operation.operatorSpan.line
          : operation.span.line,
      ...computed,
    }))
    .sort((a, b) => a.line - b.line);
};

describe("WholeBitmapOperations -- the computed type", () => {
  it("widens by a 64-bit operand and by a literal past 32 bits", () => {
    expect(
      computedIn(
        "void t(mut Byte p, i64 big, u16 h) {\n    p <- p / big;\n    p <- p % 0x100000000;\n    p <- p * h;\n}",
      ),
    ).toEqual([
      { line: 4, bits: 64, converted: [true, true], complete: true },
      { line: 5, bits: 64, converted: [true, true], complete: true },
      { line: 6, bits: 32, converted: [true, true], complete: true },
    ]);
  });

  it("leaves a shift's count and a float operand unconverted", () => {
    expect(
      computedIn(
        "void t(mut Byte p, u64 n, f64 k) {\n    p <- p << n;\n    p >><- n;\n    p <- k * p;\n    p *<- k;\n}",
      ),
    ).toEqual([
      { line: 4, bits: 32, converted: [true, false], complete: true },
      { line: 5, bits: 32, converted: [true, false], complete: true },
      { line: 6, bits: 32, converted: [false, true], complete: false },
      { line: 7, bits: 32, converted: [true, false], complete: false },
    ]);
  });

  // A nested operation is the bitmap's, and a conditional's arms decide its
  // width only when both are known
  it("types a nested operation by its bitmap and a conditional by its arms", () => {
    expect(
      computedIn(
        "void t(mut Half h, mut Byte p, bool c, f64 k) {\n    h <- (h * h) << 15;\n    p <- p + ((c = true) ? 0x100000000 : 1);\n    p <- p + ((c = true) ? k : 1);\n}",
      ),
    ).toEqual([
      { line: 4, bits: 32, converted: [true, false], complete: true },
      { line: 4, bits: 32, converted: [true, true], complete: true },
      { line: 5, bits: 64, converted: [true, true], complete: true },
      { line: 6, bits: 32, converted: [true, false], complete: false },
    ]);
  });
});
