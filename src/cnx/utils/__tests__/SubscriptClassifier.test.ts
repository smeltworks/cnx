import { describe, it, expect } from "vitest";
import SubscriptClassifier from "../SubscriptClassifier";
import type TEssentialCategory from "../../types/TEssentialCategory";
import type TPointerOrStruct from "../../types/TPointerOrStruct";

interface ITestType {
  bitWidth: number | null;
  isArray: boolean;
  isString: boolean;
  category: TEssentialCategory;
  bitmapTypeName: string | null;
  hasBits: boolean;
  pointerOrStruct: TPointerOrStruct | null;
  cSubscript: boolean;
}

const scalar = (
  category: TEssentialCategory,
  extra: Partial<ITestType> = {},
): ITestType => ({
  bitWidth: 8,
  isArray: false,
  isString: false,
  category,
  bitmapTypeName: null,
  hasBits:
    category === "signed" || category === "unsigned" || category === "floating",
  pointerOrStruct: null,
  cSubscript: false,
  ...extra,
});

const decide = (
  typeInfo: ITestType | null,
  options: {
    length?: number | null;
    isRegisterAccess?: boolean;
    isBitField?: boolean;
    isBitmapField?: boolean;
  } = {},
) =>
  SubscriptClassifier.classify({
    typeInfo,
    length: options.length ?? 1,
    isRegisterAccess: options.isRegisterAccess ?? false,
    isBitField: options.isBitField ?? false,
    isBitmapField: options.isBitmapField ?? false,
  });

describe("SubscriptClassifier", () => {
  describe("classify", () => {
    describe("register access", () => {
      it.each([1, 4])(
        "returns bit_range for a %i-bit register access",
        (length) => {
          expect(decide(null, { length, isRegisterAccess: true })).toEqual({
            kind: "bit_range",
            rejection: null,
          });
        },
      );

      it("returns bit_range for an integer register member", () => {
        expect(decide(scalar("unsigned"), { isRegisterAccess: true })).toEqual({
          kind: "bit_range",
          rejection: null,
        });
      });

      it("rejects an enum-typed register member before the register path", () => {
        expect(decide(scalar("enum"), { isRegisterAccess: true })).toEqual({
          kind: "not_indexable",
          rejection: "enum",
        });
      });

      it("rejects a bitmap-typed register member before the register path", () => {
        expect(
          decide(scalar("none", { bitmapTypeName: "Ctrl" }), {
            isRegisterAccess: true,
          }),
        ).toEqual({ kind: "not_indexable", rejection: "bitmap" });
      });
    });

    describe("array types", () => {
      it("returns array_element for array type with length 1", () => {
        expect(decide(scalar("unsigned", { isArray: true }))).toEqual({
          kind: "array_element",
          rejection: null,
        });
      });

      it("returns array_slice for array type with length 4", () => {
        expect(
          decide(scalar("unsigned", { isArray: true }), { length: 4 }),
        ).toEqual({ kind: "array_slice", rejection: null });
      });
    });

    describe("string types", () => {
      it("returns array_element for string type with length 1", () => {
        expect(decide(scalar("none", { isString: true }))).toEqual({
          kind: "array_element",
          rejection: null,
        });
      });
    });

    describe("parameter types (Issue #1100)", () => {
      // A parameter's array-ness is determined solely by its declared type
      // (isArray, from explicit `T[N]` syntax, ADR-006) — identical to local
      // variables. A parameter flag forcing array classification was the
      // Issue #579 heuristic, reverted by Issue #1100 because it broke ADR-007
      // bit-indexing for scalar parameters; the flag itself is gone (#1668
      // review: written for every parameter, read by nothing).
      it("returns bit_range for non-array parameter with [a], which is [a, 1]", () => {
        expect(decide(scalar("unsigned"))).toEqual({
          kind: "bit_range",
          rejection: null,
        });
      });

      it("returns bit_range for non-array parameter with length 4", () => {
        expect(decide(scalar("unsigned"), { length: 4 })).toEqual({
          kind: "bit_range",
          rejection: null,
        });
      });

      it("returns array_element for array parameter with length 1", () => {
        expect(decide(scalar("unsigned", { isArray: true }))).toEqual({
          kind: "array_element",
          rejection: null,
        });
      });
    });

    describe("scalar types (bit manipulation)", () => {
      it.each([
        ["u8", "unsigned", 1],
        ["u16", "unsigned", 4],
        ["i32", "signed", 1],
        ["f32", "floating", 1],
      ] as const)(
        "returns bit_range for scalar %s with length %i",
        (_baseType, category, length) => {
          expect(decide(scalar(category), { length })).toEqual({
            kind: "bit_range",
            rejection: null,
          });
        },
      );
    });

    describe("non-integer types (#1609)", () => {
      it.each([
        ["an enum value", scalar("enum"), "enum"],
        [
          "a C string",
          scalar("none", { pointerOrStruct: "cstring" }),
          "cstring",
        ],
        ["a struct", scalar("none", { pointerOrStruct: "struct" }), "struct"],
        [
          "an opaque handle",
          scalar("none", { pointerOrStruct: "handle" }),
          "handle",
        ],
        [
          "a whole bitmap",
          scalar("none", { bitmapTypeName: "Ctrl" }),
          "bitmap",
        ],
        ["a bool", scalar("boolean"), "no_bits"],
        ["a char", scalar("character"), "no_bits"],
      ])("does not bit-index %s", (_why, typeInfo, rejection) => {
        expect(decide(typeInfo)).toEqual({ kind: "not_indexable", rejection });
      });

      it("bit-indexes an enum field of a bitmap (ADR-034)", () => {
        expect(
          decide(scalar("enum", { bitWidth: 3 }), {
            isBitField: true,
            isBitmapField: true,
          }),
        ).toEqual({ kind: "bit_range", rejection: null });
      });

      it("does not bit-index a one-bit enum field (E0856)", () => {
        expect(
          decide(scalar("enum", { bitWidth: 1 }), {
            isBitField: true,
            isBitmapField: true,
          }),
        ).toEqual({ kind: "not_indexable", rejection: "no_bits" });
      });

      it("rejects an enum-typed C struct bit-field (ADR-007)", () => {
        expect(
          decide(scalar("enum", { bitWidth: 3, cSubscript: true }), {
            isBitField: true,
            isBitmapField: false,
          }),
        ).toEqual({ kind: "not_indexable", rejection: "enum" });
      });

      it("rejects a header enum even though C can subscript it", () => {
        expect(decide(scalar("enum", { cSubscript: true }))).toEqual({
          kind: "not_indexable",
          rejection: "enum",
        });
      });

      it("leaves a C-subscriptable value to C as array access", () => {
        expect(
          decide(
            scalar("none", { pointerOrStruct: "cstring", cSubscript: true }),
          ),
        ).toEqual({ kind: "not_indexable", rejection: "cstring" });
        expect(decide(scalar("unsigned", { cSubscript: true }))).toEqual({
          kind: "bit_range",
          rejection: null,
        });
        expect(decide(scalar("none", { cSubscript: true }))).toEqual({
          kind: "array_element",
          rejection: null,
        });
      });
    });

    describe("null type info", () => {
      it("returns array_element for null type with length 1 (safety default)", () => {
        expect(decide(null)).toEqual({
          kind: "array_element",
          rejection: null,
        });
      });

      it("returns array_slice for null type with length 4 (safety default)", () => {
        expect(decide(null, { length: 4 })).toEqual({
          kind: "array_slice",
          rejection: null,
        });
      });
    });
  });

  describe("errorCodeOf", () => {
    it.each([
      ["cstring", "E0925"],
      ["handle", "E0925"],
      ["struct", "E0925"],
      ["enum", "E0925"],
      ["bitmap", "E0883"],
      ["no_bits", "E0856"],
    ] as const)("reports %s as %s", (reason, code) => {
      expect(SubscriptClassifier.errorCodeOf(reason)).toBe(code);
    });
  });

  describe("isArrayAccess", () => {
    it("returns true for null type info (safety default)", () => {
      expect(SubscriptClassifier.isArrayAccess(null)).toBe(true);
    });

    it("returns true for array type", () => {
      expect(
        SubscriptClassifier.isArrayAccess(
          scalar("unsigned", { isArray: true }),
        ),
      ).toBe(true);
    });

    it("returns true for string type", () => {
      expect(
        SubscriptClassifier.isArrayAccess(scalar("none", { isString: true })),
      ).toBe(true);
    });

    it("returns false for non-array parameter type (Issue #1100)", () => {
      expect(SubscriptClassifier.isArrayAccess(scalar("unsigned"))).toBe(false);
    });

    it("returns true for array parameter type", () => {
      expect(
        SubscriptClassifier.isArrayAccess(
          scalar("unsigned", { isArray: true }),
        ),
      ).toBe(true);
    });

    it("returns false for scalar non-parameter type", () => {
      expect(SubscriptClassifier.isArrayAccess(scalar("unsigned"))).toBe(false);
    });
  });

  describe("depthLimit", () => {
    it.each([
      ["u8", 0, 1],
      ["i64", 2, 3],
      ["f32", 0, 1],
      ["f64", 1, 2],
      ["bool", 0, null],
      ["bool", 2, 2],
      ["char", 0, null],
      ["char", 1, 1],
    ])("%s with %i dimension(s) takes %i subscript(s)", (type, dims, limit) => {
      expect(SubscriptClassifier.depthLimit(type, dims)).toBe(limit);
    });

    it.each(["string", "Point", "EColor"])("does not measure %s", (type) => {
      expect(SubscriptClassifier.depthLimit(type, 1)).toBeNull();
    });
  });

  describe("fieldDepthLimit", () => {
    it.each([
      [1, 0],
      [3, 1],
      [8, 1],
    ])("a %i-bit field takes %i subscript(s)", (width, limit) => {
      expect(SubscriptClassifier.fieldDepthLimit(width)).toBe(limit);
    });
  });
});
