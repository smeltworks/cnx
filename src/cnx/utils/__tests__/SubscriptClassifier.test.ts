import { describe, it, expect } from "vitest";
import SubscriptClassifier from "../SubscriptClassifier";
import type TEssentialCategory from "../../types/TEssentialCategory";

interface ITestType {
  baseType: string;
  bitWidth: number | null;
  isArray: boolean;
  isString?: boolean;
  category: TEssentialCategory;
  bitmapTypeName?: string | null;
  structTypeName?: string | null;
  handleTypeName?: string | null;
}

const scalar = (
  baseType: string,
  category: TEssentialCategory,
  extra: Partial<ITestType> = {},
): ITestType => ({
  baseType,
  bitWidth: 8,
  isArray: false,
  category,
  ...extra,
});

describe("SubscriptClassifier", () => {
  describe("classify", () => {
    describe("register access", () => {
      it.each([1, 4])(
        "returns bit_range for a %i-bit register access",
        (length) => {
          expect(
            SubscriptClassifier.classify({
              typeInfo: null,
              length,
              isRegisterAccess: true,
            }),
          ).toEqual({ kind: "bit_range", rejection: null });
        },
      );

      it("returns bit_range for a register member typed by a bitmap", () => {
        expect(
          SubscriptClassifier.classify({
            typeInfo: scalar("Ctrl", "none", { bitmapTypeName: "Ctrl" }),
            length: 1,
            isRegisterAccess: true,
          }),
        ).toEqual({ kind: "bit_range", rejection: null });
      });
    });

    describe("array types", () => {
      it("returns array_element for array type with length 1", () => {
        const typeInfo = scalar("u8", "unsigned", { isArray: true });
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 1,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "array_element", rejection: null });
      });

      it("returns array_slice for array type with length 4", () => {
        const typeInfo = scalar("u8", "unsigned", { isArray: true });
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 4,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "array_slice", rejection: null });
      });
    });

    describe("string types", () => {
      it("returns array_element for string type with length 1", () => {
        const typeInfo = scalar("string", "none", { isString: true });
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 1,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "array_element", rejection: null });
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
        const typeInfo = scalar("u8", "unsigned");
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 1,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "bit_range", rejection: null });
      });

      it("returns bit_range for non-array parameter with length 4", () => {
        const typeInfo = scalar("u8", "unsigned");
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 4,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "bit_range", rejection: null });
      });

      it("returns array_element for array parameter with length 1", () => {
        const typeInfo = scalar("u8", "unsigned", { isArray: true });
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 1,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "array_element", rejection: null });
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
        (baseType, category, length) => {
          const typeInfo = scalar(baseType, category);
          expect(
            SubscriptClassifier.classify({
              typeInfo,
              length,
              isRegisterAccess: false,
            }),
          ).toEqual({ kind: "bit_range", rejection: null });
        },
      );
    });

    describe("non-integer types (#1609)", () => {
      it.each([
        ["an enum value", scalar("EColor", "enum"), "enum"],
        ["a C string", scalar("cstring", "none"), "cstring"],
        [
          "a struct",
          scalar("Point", "none", { structTypeName: "Point" }),
          "struct",
        ],
        [
          "an opaque handle",
          scalar("Port", "none", { handleTypeName: "Port" }),
          "handle",
        ],
        [
          "a whole bitmap",
          scalar("Ctrl", "none", { bitmapTypeName: "Ctrl" }),
          "bitmap",
        ],
        ["a bool", scalar("bool", "boolean"), "no_bits"],
        ["a char", scalar("char", "character"), "no_bits"],
      ])("does not bit-index %s", (_why, typeInfo, rejection) => {
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 1,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "not_indexable", rejection });
      });

      it("bit-indexes an enum field of a bitmap (ADR-034)", () => {
        const typeInfo = scalar("EColor", "enum", { bitWidth: 3 });
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 1,
            isRegisterAccess: false,
            isBitField: true,
          }),
        ).toEqual({ kind: "bit_range", rejection: null });
      });

      it("does not bit-index a one-bit enum field (E0856)", () => {
        const typeInfo = scalar("EColor", "enum", { bitWidth: 1 });
        expect(
          SubscriptClassifier.classify({
            typeInfo,
            length: 1,
            isRegisterAccess: false,
            isBitField: true,
          }),
        ).toEqual({ kind: "not_indexable", rejection: "no_bits" });
      });
    });

    describe("null type info", () => {
      it("returns array_element for null type with length 1 (safety default)", () => {
        expect(
          SubscriptClassifier.classify({
            typeInfo: null,
            length: 1,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "array_element", rejection: null });
      });

      it("returns array_slice for null type with length 4 (safety default)", () => {
        expect(
          SubscriptClassifier.classify({
            typeInfo: null,
            length: 4,
            isRegisterAccess: false,
          }),
        ).toEqual({ kind: "array_slice", rejection: null });
      });
    });
  });

  describe("isArrayAccess", () => {
    it("returns true for null type info (safety default)", () => {
      expect(SubscriptClassifier.isArrayAccess(null)).toBe(true);
    });

    it("returns true for array type", () => {
      expect(
        SubscriptClassifier.isArrayAccess(
          scalar("u8", "unsigned", { isArray: true }),
        ),
      ).toBe(true);
    });

    it("returns true for string type", () => {
      expect(
        SubscriptClassifier.isArrayAccess(
          scalar("string", "none", { isString: true }),
        ),
      ).toBe(true);
    });

    it("returns false for non-array parameter type (Issue #1100)", () => {
      expect(SubscriptClassifier.isArrayAccess(scalar("u8", "unsigned"))).toBe(
        false,
      );
    });

    it("returns true for array parameter type", () => {
      expect(
        SubscriptClassifier.isArrayAccess(
          scalar("u8", "unsigned", { isArray: true }),
        ),
      ).toBe(true);
    });

    it("returns false for scalar non-parameter type", () => {
      expect(SubscriptClassifier.isArrayAccess(scalar("u8", "unsigned"))).toBe(
        false,
      );
    });
  });

  describe("depthLimit", () => {
    it.each([
      ["u8", 0, 1],
      ["i64", 2, 3],
      ["f32", 0, 1],
      ["f64", 1, 2],
      ["bool", 0, 0],
      ["bool", 2, 2],
      ["char", 0, 0],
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
