/**
 * How an argument to a C function is written (#1991): by its address for a
 * pointer parameter, or as it is. #1978: only an object -- a variable, a
 * field, an element, a header's variable -- is passed by its address; a value
 * with none is 2.1's E0970 and never reaches here as one.
 */
import { describe, it, expect } from "vitest";
import CArgumentAddress from "../CArgumentAddress";
import type ICArgumentFacts from "../types/ICArgumentFacts";
import SymbolTable from "../../../PARSE/3-Declare/SymbolTable";
import TestSourceSpan from "../../../types/__testUtils__/testSourceSpan";
import ESourceLanguage from "../../../utils/types/ESourceLanguage";
import TestCTypeContext from "../../../utils/__testUtils__/testCTypeContext";
import type ICTypeContext from "../../../utils/types/ICTypeContext";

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
    isArray: false,
    held: null,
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
          TestCTypeContext.of(),
        ),
      ).toBe("address-of");
    },
  );

  // #1609: `count_t` is a `uint32_t`, so a `u32` object is one
  it("passes a number by its address for a pointer to its typedef", () => {
    const symbolTable = new SymbolTable();
    symbolTable.addCSymbol({
      name: "count_t",
      kind: "type",
      sourceLanguage: ESourceLanguage.C,
      sourceFile: "c.h",
      span: TestSourceSpan.at(1),
      visibility: "public",
      type: "uint32_t",
    });
    const formFor = (argType: string, argCType: string) =>
      CArgumentAddress.formOf(
        facts(argType, argCType, "count_t*"),
        queries,
        TestCTypeContext.of(symbolTable),
      );
    expect(formFor("u32", "uint32_t")).toBe("address-of");
    expect(formFor("u8", "uint8_t")).toBe("as-written");
  });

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
          TestCTypeContext.of(),
        ),
      ).toBe("as-written");
    },
  );

  it("lets a whole array decay, and passes a value parameter as it is", () => {
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t", "uint32_t*", { isArray: true }),
        queries,
        TestCTypeContext.of(),
      ),
    ).toBe("as-written");
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t", "uint32_t"),
        queries,
        TestCTypeContext.of(),
      ),
    ).toBe("as-written");
  });

  it("passes a callback-promoted parameter as the pointer it holds", () => {
    expect(
      CArgumentAddress.formOf(
        facts("CPoint", "CPoint", "CPoint*", { promotedHandle: true }),
        queries,
        TestCTypeContext.of(),
      ),
    ).toBe("promoted-handle");
  });

  it("fills a scanf argument with no parameter by its address", () => {
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t", null, { filledByFormat: true }),
        queries,
        TestCTypeContext.of(),
      ),
    ).toBe("address-of");
    expect(
      CArgumentAddress.formOf(
        facts("u32", "uint32_t", null),
        queries,
        TestCTypeContext.of(),
      ),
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
    getStructFields: () => undefined,
  } as unknown as ICTypeContext["symbolTable"];

  it.each([
    ["a function type parameter", "Handler", "Handler**", "address-of"],
    ["a function type parameter", "Handler", "HandlerAlias**", "address-of"],
    ["a function type parameter", "Handler", "int**", "as-written"],
    ["a function type parameter", "Handler", "void**", "as-written"],
    ["a function type parameter", "Handler", "Handler*", "as-written"],
  ])("passes %s of %s for a %s %s", (_kind, argType, paramType, form) => {
    expect(
      CArgumentAddress.formOf(
        // 2.1 holds a parameter of a C function type one pointer deep
        facts(argType, argType, paramType, {
          held: { cType: argType, depth: 1 },
        }),
        queries,
        TestCTypeContext.of(symbols),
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
        facts("Dev", "Dev", paramType, { held: { cType: "Dev", depth: 1 } }),
        queries,
        TestCTypeContext.of(symbols),
      ),
    ).toBe(form);
  });
});

describe("CArgumentAddress.formOf for a typedef of a pointer (#2541)", () => {
  // `typedef CPoint* PointRef;`: a `PointRef` is as deep as the `CPoint*` it
  // names, and a parameter of either reads as that pointer
  const symbols = {
    getCSymbol: (name: string) =>
      name === "PointRef" ? { kind: "type", type: "CPoint*" } : undefined,
    getCppSymbol: () => undefined,
  } as unknown as ICTypeContext["symbolTable"];

  // 2.1 holds a `PointRef` one pointer deep, as its typedef spells it
  const pointRef = { held: { cType: "PointRef", depth: 1 } };

  it("passes such a value as itself where its pointer is the parameter", () => {
    expect(
      CArgumentAddress.formOf(
        facts("PointRef", "PointRef", "CPoint*", pointRef),
        queries,
        TestCTypeContext.of(symbols),
      ),
    ).toBe("as-written");
  });

  it("passes its address to an out-parameter of it", () => {
    // `void point_away(PointRef* out)`, which 1.4 reads as `CPoint**`
    expect(
      CArgumentAddress.formOf(
        facts("PointRef", "PointRef", "CPoint**", pointRef),
        queries,
        TestCTypeContext.of(symbols),
      ),
    ).toBe("address-of");
    // NEGATIVE CONTROL: with no typedef to follow, 2.1 holds it as no
    // pointer, and no `CPoint**` takes its address
    expect(
      CArgumentAddress.formOf(
        facts("PointRef", "PointRef", "CPoint**"),
        queries,
        TestCTypeContext.of(),
      ),
    ).toBe("as-written");
  });

  it("passes a struct by its address to a parameter read as its pointer", () => {
    // `void move_right(PointRef corner)`, which 1.4 reads as `CPoint*`
    expect(
      CArgumentAddress.formOf(
        facts("CPoint", "CPoint", "CPoint*"),
        queries,
        TestCTypeContext.of(symbols),
      ),
    ).toBe("address-of");
  });
});
