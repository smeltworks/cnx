/**
 * How an argument to a C function is written (#1991): by its address for a
 * pointer parameter, or as it is. #1978: only an object -- a variable, a
 * field, an element, a header's variable -- is passed by its address; a value
 * with none is 2.1's E0970 and never reaches here as one.
 */
import { describe, it, expect } from "vitest";
import CArgumentAddress from "../CArgumentAddress";
import type ICArgumentFacts from "../types/ICArgumentFacts";

const queries = {
  isKnownStruct: (name: string) => name === "CPoint",
  isIntegerType: (name: string) => /^[ui](8|16|32|64)$/.test(name),
  isFloatType: (name: string) => name === "f32" || name === "f64",
};

/** One argument's facts: an object of `argType` for a `paramType` */
function facts(
  argType: string | null,
  paramType: string | null,
  overrides: Partial<ICArgumentFacts> = {},
): ICArgumentFacts {
  return {
    param:
      paramType === null
        ? undefined
        : { baseType: paramType, isConst: true, isArray: false },
    filledByFormat: false,
    promotedHandle: false,
    argType,
    declared: undefined,
    isObject: true,
    isArray: false,
    isHandleArrayElement: false,
    isHandleField: false,
    isFunctionTypeParameter: false,
    ...overrides,
  };
}

describe("CArgumentAddress.formOf", () => {
  it.each([
    ["a cnx scalar", "u32", "uint32_t*"],
    ["a header's scalar the target sizes", "size_t", "size_t*"],
    ["a struct", "CPoint", "CPoint*"],
  ])("passes %s object by its address", (_kind, argType, paramType) => {
    expect(CArgumentAddress.formOf(facts(argType, paramType), queries)).toBe(
      "address-of",
    );
  });

  it.each([
    ["a cnx scalar", "u32", "uint32_t*"],
    ["a header's scalar the target sizes", "size_t", "size_t*"],
    ["a struct", "CPoint", "CPoint*"],
  ])(
    "passes %s value with no address as it is",
    (_kind, argType, paramType) => {
      expect(
        CArgumentAddress.formOf(
          facts(argType, paramType, { isObject: false }),
          queries,
        ),
      ).toBe("as-written");
    },
  );

  it("passes an object of another type as it is", () => {
    expect(CArgumentAddress.formOf(facts("u8", "uint32_t*"), queries)).toBe(
      "as-written",
    );
    expect(CArgumentAddress.formOf(facts("size_t", "uint32_t*"), queries)).toBe(
      "as-written",
    );
  });

  it("lets a whole array decay, and passes a value parameter as it is", () => {
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t*", { isArray: true }),
        queries,
      ),
    ).toBe("as-written");
    expect(CArgumentAddress.formOf(facts("u32", "uint32_t"), queries)).toBe(
      "as-written",
    );
  });

  it("passes a callback-promoted parameter as the pointer it holds", () => {
    expect(
      CArgumentAddress.formOf(
        facts("CPoint", "CPoint*", { promotedHandle: true }),
        queries,
      ),
    ).toBe("promoted-handle");
  });

  it("fills a scanf argument with no parameter by its address", () => {
    expect(
      CArgumentAddress.formOf(
        facts("u32", null, { filledByFormat: true }),
        queries,
      ),
    ).toBe("address-of");
    expect(CArgumentAddress.formOf(facts("u32", null), queries)).toBe(
      "as-written",
    );
  });
});
