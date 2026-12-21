/**
 * Unit tests for ArrayInitHelper
 *
 * Issue #644: Tests for the extracted array initialization helper.
 * Migrated to use TranspileState instead of constructor DI.
 */

import { describe, it, expect, beforeEach, vi } from "vitest";
import ComplianceAnnotations from "../../../../2-Plan/ComplianceAnnotations";
import ArrayInitHelper from "../ArrayInitHelper";
import TranspileState from "../../../../TranspileState";

/**
 * Default callbacks for testing.
 */
const defaultCallbacks = {
  state: new TranspileState(),
  generateExpression: vi.fn(() => "{1, 2, 3}"),
  // #1445: a thunk now. It used to compute the suffix from fake dimension
  // nodes; the helper never read them, so the fake only ever fed this mock.
  generateArrayDimensions: vi.fn(() => "[3]"),
};

let state = new TranspileState();

describe("ArrayInitHelper", () => {
  beforeEach(() => {
    state = new TranspileState();
    vi.clearAllMocks();
  });

  describe("processArrayInit", () => {
    it("returns null when not an array initializer", () => {
      // TranspileState not modified by generateExpression mock (stays at 0)
      const result = ArrayInitHelper.processArrayInit(
        "arr",
        false,
        3,
        defaultCallbacks,
        state,
      );

      expect(result).toBeNull();
    });

    it("handles size inference with array initializer", () => {
      const callbacks = {
        state: new TranspileState(),
        generateExpression: vi.fn(() => {
          // Simulate generateExpression setting array init state
          state.lastArrayInitCount = 3;
          return "{1, 2, 3}";
        }),
        generateArrayDimensions: vi.fn(() => ""),
      };

      const result = ArrayInitHelper.processArrayInit(
        "arr",
        true, // hasEmptyArrayDim
        3, // #1664 box 3: the size 1.3 counted, the one the `.h` states
        callbacks,
        state,
      );

      expect(result).not.toBeNull();
      expect(result!.isArrayInit).toBe(true);
      expect(result!.dimensionSuffix).toBe("[3]");
      expect(result!.initValue).toBe("{1, 2, 3}");
    });

    it("asserts, since #1322, that the fill-all form never reaches an inferred size (E0876 owns it)", () => {
      const callbacks = {
        state: new TranspileState(),
        generateExpression: vi.fn(() => {
          state.lastArrayFillValue = "0";
          return "{0}";
        }),
        generateArrayDimensions: vi.fn(() => ""),
      };

      expect(() =>
        ArrayInitHelper.processArrayInit(
          "arr",
          true, // hasEmptyArrayDim
          null,
          callbacks,
          state,
        ),
      ).toThrow("E0876 rejects the fill-all form");
    });

    it("takes an inferred size from the declaration, and asserts the rendered list agrees (#1664 box 3)", () => {
      // The `.h` is written from the size 1.3 counted. Render used to count
      // the elements it had just rendered -- a second derivation that emitted
      // `n[2]` against the header's `n[2][3]` for `u8[][3] n` (#1822).
      const callbacks = {
        state: new TranspileState(),
        generateExpression: vi.fn(() => {
          state.lastArrayInitCount = 3;
          return "{1, 2, 3}";
        }),
        generateArrayDimensions: vi.fn(() => ""),
      };

      expect(() =>
        ArrayInitHelper.processArrayInit("arr", true, 4, callbacks, state),
      ).toThrow("1.3 counted [4] for 'arr' but 3 element(s) rendered");
    });

    it("asserts that an inferred size reaches render with the declaration's count (#1664 box 3)", () => {
      const callbacks = {
        state: new TranspileState(),
        generateExpression: vi.fn(() => {
          state.lastArrayInitCount = 3;
          return "{1, 2, 3}";
        }),
        generateArrayDimensions: vi.fn(() => ""),
      };

      expect(() =>
        ArrayInitHelper.processArrayInit("arr", true, null, callbacks, state),
      ).toThrow("a declaration fact that never reached render");
    });

    it("asserts, since #1322, that a short initializer never reaches emission (E0866 owns it)", () => {
      const callbacks = {
        state: new TranspileState(),
        generateExpression: vi.fn(() => {
          state.lastArrayInitCount = 2; // Only 2 elements
          return "{1, 2}";
        }),
        generateArrayDimensions: vi.fn(() => "[3]"),
      };

      expect(() =>
        ArrayInitHelper.processArrayInit(
          "arr",
          false,
          3, // declared size
          callbacks,
          state,
        ),
      ).toThrow("E0866 rejects 2 for [3]");
    });

    it("leaves a fill-all as rendered: the walker expands it (#2110)", () => {
      const callbacks = {
        state: new TranspileState(),
        generateExpression: vi.fn(() => {
          state.lastArrayFillValue = "1";
          return "{1, 1, 1}";
        }),
        generateArrayDimensions: vi.fn(() => "[3]"),
      };

      const result = ArrayInitHelper.processArrayInit(
        "arr",
        false,
        3,
        callbacks,
        state,
      );

      expect(result).not.toBeNull();
      expect(result!.initValue).toBe("{1, 1, 1}");
    });

    it("does not expand fill-all for zero value", () => {
      const callbacks = {
        state: new TranspileState(),
        generateExpression: vi.fn(() => {
          state.lastArrayFillValue = "0";
          return "{0}";
        }),
        generateArrayDimensions: vi.fn(() => "[3]"),
      };

      const result = ArrayInitHelper.processArrayInit(
        "arr",
        false,
        3,
        callbacks,
        state,
      );

      expect(result).not.toBeNull();
      expect(result!.initValue).toBe("{0}"); // Not expanded
    });
  });
  describe("fillAll", () => {
    it.each([
      ["C", false],
      ["C++", true],
    ])("repeats the value once per planned slot (#2110), in %s", (_, cpp) => {
      expect(ArrayInitHelper.fillAll("7U", 3, false, cpp)).toBe("{7U, 7U, 7U}");
      expect(ArrayInitHelper.fillAll('"ab"', 2, false, cpp)).toBe(
        '{"ab", "ab"}',
      );
    });

    it("writes a fill whose size did not fold, a zero (E0866), as an annotated {0} in C", () => {
      const annotated = `{0} ${ComplianceAnnotations.render(ComplianceAnnotations.ZERO_FILL)}`;
      expect(ArrayInitHelper.fillAll("0U", null, false, false)).toBe(annotated);
      expect(ArrayInitHelper.fillAll("Color__RED", null, false, false)).toBe(
        annotated,
      );
    });

    it("keeps a fill whose size did not fold as {v} in C++, which converts no 0 to an enum", () => {
      expect(ArrayInitHelper.fillAll("Color__RED", null, false, true)).toBe(
        "{Color__RED}",
      );
    });

    it("leaves a zero or empty-string fill as {v}, which C zero-fills", () => {
      expect(ArrayInitHelper.fillAll("0", 4, false, false)).toBe("{0}");
      expect(ArrayInitHelper.fillAll('""', 4, false, false)).toBe('{""}');
    });

    it("names each slot's index when the list is indexed", () => {
      expect(ArrayInitHelper.fillAll("point", 3, true, false)).toBe(
        "{[0] = point, [1] = point, [2] = point}",
      );
    });

    it("refuses an indexed fill whose size did not fold", () => {
      expect(() => ArrayInitHelper.fillAll("point", null, true, false)).toThrow(
        "E0866 rejects a fill other than zero",
      );
    });
  });

  describe("list", () => {
    it("keeps elements positional unless the list is indexed", () => {
      expect(ArrayInitHelper.list(["a", "b"], false)).toBe("{a, b}");
      expect(ArrayInitHelper.list(["a", "b"], true)).toBe("{[0] = a, [1] = b}");
    });
  });

  // #2205: a temporary holds its elements read-only. A `const` before a
  // pointer type is what it points to, so a pointer's own follows its `*`
  describe("read-only temporaries", () => {
    const array = (elementCType: string) => ({
      elementCType,
      dimensions: [2],
      fromList: true,
      fromArray: false,
      groupedSource: false,
      volatileTarget: false,
    });

    it.each([
      ["uint8_t", "(const uint8_t[2]){1U, 2U}", "typedef const uint8_t"],
      [
        "const char*",
        '(const char* const[2]){"a", "b"}',
        "typedef const char* const",
      ],
    ])("passes a list for an array of %s", (elementCType, inC, typedef) => {
      const list = elementCType === "uint8_t" ? "{1U, 2U}" : '{"a", "b"}';
      expect(
        ArrayInitHelper.arrayArgument(array(elementCType), list, state),
      ).toBe(inC);
      const cpp = new TranspileState();
      cpp.cppMode = true;
      ArrayInitHelper.arrayArgument(array(elementCType), list, cpp);
      expect(cpp.pendingTempDeclarations).toContain(
        `${typedef} cnx_tmp0_t[2];`,
      );
    });

    it("declares a temporary of a pointer element const itself", () => {
      expect(
        ArrayInitHelper.temporaryArray(
          array("const char*"),
          '{"a", "b"}',
          state,
        ).declaration,
      ).toBe('const char* const cnx_tmp0[2] = {"a", "b"};');
    });
  });
});
