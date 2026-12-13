/**
 * Third review of #2604: a subscript's length, folded once per file by 2.1
 * and read from the stored map by E0872, 2.2's plans and 2.3's masks.
 */
import { describe, expect, it } from "vitest";
import SubscriptWidth from "../../../../cnx/utils/SubscriptWidth";
import type IBitmapFieldProjection from "../../../../cnx/types/IBitmapFieldProjection";
import type TExpression from "../../../../cnx/types/syntax/TExpression";
import type TPostfixOpSyntax from "../../../../cnx/types/syntax/TPostfixOpSyntax";
import testAnalysisContextFor from "../TRANSPILE/1-Analyze/testAnalysisContextFor";

/** The widths the file stores, smallest first */
const widthsOf = (source: string): number[] => {
  const { syntax, context } = testAnalysisContextFor(source, {
    cppMode: false,
  });
  return [...SubscriptWidth.ofProgram(syntax, context).values()].sort(
    (a, b) => a - b,
  );
};

describe("SubscriptWidth.ofProgram", () => {
  it("stores each length that folds to a positive number, once", () => {
    const widths = widthsOf(
      `u8 EIGHT <- 8;
       void f(u32 v, u8 w) {
         mut u32 x <- 0;
         x[0, 4] <- v;
         x[4, EIGHT] <- v;
         u32 r <- x[0, 4 + 2];
       }`,
    );
    expect(widths).toEqual([4, 6, 8]);
  });

  it("stores no length known only at run time, or folding to 0", () => {
    const widths = widthsOf(
      `u8 ZERO <- 0;
       void f(u32 v, u8 w) {
         mut u32 x <- 0;
         x[0, w] <- v;
         x[8, ZERO] <- v;
       }`,
    );
    expect(widths).toEqual([]);
  });
});

describe("SubscriptWidth.written", () => {
  const length = { kind: "literal" } as unknown as TExpression;
  const range = (stored: TExpression | null): TPostfixOpSyntax =>
    ({ kind: "subscript", start: length, length: stored }) as TPostfixOpSyntax;
  const widths = new Map([[length, 8]]);

  it("is a field's declared width", () => {
    const layout: IBitmapFieldProjection = {
      offset: 2,
      width: 3,
      typeName: null,
      enumType: null,
    };
    expect(
      SubscriptWidth.written(
        { bitmapType: "Flags", fieldName: "Mode", layout },
        range(length),
        widths,
      ),
    ).toBe(3);
  });

  it("is one bit for x[start], and the stored length for x[start, n]", () => {
    expect(SubscriptWidth.written(null, range(null), widths)).toBe(1);
    expect(SubscriptWidth.written(null, range(length), widths)).toBe(8);
  });

  it("is null for a length the map does not hold, or no subscript", () => {
    const runtime = { kind: "identifier" } as unknown as TExpression;
    expect(SubscriptWidth.written(null, range(runtime), widths)).toBeNull();
    expect(
      SubscriptWidth.written(
        null,
        { kind: "member", name: "x" } as TPostfixOpSyntax,
        widths,
      ),
    ).toBeNull();
  });
});
