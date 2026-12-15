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

/**
 * One argument's facts: an object of `argType`, which C spells `argCType`,
 * for a `paramType`
 */
function facts(
  argType: string | null,
  argCType: string | null,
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
    argCType,
    declared: undefined,
    isArray: false,
    isHandleArrayElement: false,
    isHandleField: false,
    isFunctionTypeParameter: false,
    ...overrides,
  };
}

describe("CArgumentAddress.formOf", () => {
  it.each([
    ["a cnx scalar", "u32", "uint32_t", "uint32_t*"],
    ["a header's scalar the target sizes", "u64", "size_t", "size_t*"],
    ["a struct", "CPoint", "CPoint", "CPoint*"],
  ])(
    "passes %s object by its address",
    (_kind, argType, argCType, paramType) => {
      expect(
        CArgumentAddress.formOf(
          facts(argType, argCType, paramType),
          queries,
          null,
        ),
      ).toBe("address-of");
    },
  );

  it.each([
    ["a narrower scalar", "u8", "uint8_t", "uint32_t*"],
    ["a header's size_t", "u64", "size_t", "uint64_t*"],
    [
      "a cnx u64, which a target may size apart from size_t",
      "u64",
      "uint64_t",
      "size_t*",
    ],
  ])(
    "passes %s for another type as it is",
    (_kind, argType, argCType, paramType) => {
      expect(
        CArgumentAddress.formOf(
          facts(argType, argCType, paramType),
          queries,
          null,
        ),
      ).toBe("as-written");
    },
  );

  it("lets a whole array decay, and passes a value parameter as it is", () => {
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t", "uint32_t*", { isArray: true }),
        queries,
        null,
      ),
    ).toBe("as-written");
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t", "uint32_t"),
        queries,
        null,
      ),
    ).toBe("as-written");
  });

  it("passes a callback-promoted parameter as the pointer it holds", () => {
    expect(
      CArgumentAddress.formOf(
        facts("CPoint", "CPoint", "CPoint*", { promotedHandle: true }),
        queries,
        null,
      ),
    ).toBe("promoted-handle");
  });

  it("fills a scanf argument with no parameter by its address", () => {
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t", null, { filledByFormat: true }),
        queries,
        null,
      ),
    ).toBe("address-of");
    expect(
      CArgumentAddress.formOf(facts("u32", "uint32_t", null), queries, null),
    ).toBe("as-written");
  });
});

describe("CArgumentAddress.formOf a value already a pointer (Devin, #2746)", () => {
  // `HandlerAlias` names `Handler`, and `Dev` is the typedef of `struct _dev`
  const typedefs = new Map([
    ["HandlerAlias", "Handler"],
    ["Dev", "struct _dev"],
  ]);
  const symbols = {
    getCSymbol: (name: string) => {
      const type = typedefs.get(name);
      return type === undefined ? undefined : { kind: "type", type };
    },
    getCppSymbol: () => undefined,
  } as unknown as Parameters<typeof CArgumentAddress.formOf>[2];

  it.each([
    ["a function type parameter", "Handler", "Handler**", "address-of"],
    ["a function type parameter", "Handler", "HandlerAlias**", "address-of"],
    ["a function type parameter", "Handler", "int**", "as-written"],
    ["a function type parameter", "Handler", "void**", "as-written"],
    ["a function type parameter", "Handler", "Handler*", "as-written"],
  ])("passes %s of %s for a %s %s", (_kind, argType, paramType, form) => {
    expect(
      CArgumentAddress.formOf(
        facts(argType, argType, paramType, { isFunctionTypeParameter: true }),
        queries,
        symbols,
      ),
    ).toBe(form);
  });

  it.each([
    ["Dev**", "address-of"],
    ["struct _dev**", "address-of"],
    ["Other**", "as-written"],
  ])("passes a handle for a %s %s", (paramType, form) => {
    expect(
      CArgumentAddress.formOf(
        facts("Dev", "Dev", paramType, { isHandleField: true }),
        queries,
        symbols,
      ),
    ).toBe(form);
  });
});
