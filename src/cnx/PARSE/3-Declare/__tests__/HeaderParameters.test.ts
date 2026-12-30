/**
 * #2745: 1.3 records a C header's parameters and a C++ one's through one
 * mapping, so what the lowering says about a declarator reaches the symbol.
 */
import { describe, it, expect } from "vitest";
import HeaderParameters from "../HeaderParameters";

describe("HeaderParameters", () => {
  it("keeps every fact the lowering records", () => {
    expect(
      HeaderParameters.fromLowered([
        {
          name: "rows",
          type: "int",
          isConst: true,
          isArray: true,
          arrayDimensions: ["2", "8"],
          isVolatile: true,
        },
        {
          name: "names",
          type: "char*",
          isConst: false,
          isArray: true,
          constPointerElement: true,
        },
        {
          name: "make",
          type: "int",
          isConst: false,
          isArray: false,
          isNestedDeclarator: true,
          isFunctionPointer: true,
        },
        {
          name: "count",
          type: "int",
          isConst: true,
          isArray: false,
          isReference: true,
          hasDefault: true,
        },
        {
          name: "spare",
          type: "int",
          isConst: false,
          isArray: false,
          isReference: true,
          isRvalueReference: true,
        },
      ]),
    ).toEqual([
      {
        name: "rows",
        type: "int",
        isConst: true,
        isArray: true,
        arrayDimensions: ["2", "8"],
        isVolatile: true,
      },
      {
        name: "names",
        type: "char*",
        isConst: false,
        isArray: true,
        constPointerElement: true,
      },
      {
        name: "make",
        type: "int",
        isConst: false,
        isArray: false,
        isNestedDeclarator: true,
        isFunctionPointer: true,
      },
      {
        name: "count",
        type: "int",
        isConst: true,
        isArray: false,
        isReference: true,
        hasDefault: true,
      },
      {
        name: "spare",
        type: "int",
        isConst: false,
        isArray: false,
        isReference: true,
        isRvalueReference: true,
      },
    ]);
  });

  // NEGATIVE CONTROL: a fact the lowering leaves out stays out, so a C
  // parameter never reads as a reference or a defaulted one
  it("adds no fact the lowering did not record", () => {
    expect(
      HeaderParameters.fromLowered([
        { name: "value", type: "int", isConst: false, isArray: false },
      ]),
    ).toEqual([{ name: "value", type: "int", isConst: false, isArray: false }]);
  });
});
