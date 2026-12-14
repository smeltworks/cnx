/**
 * #2541: an argument whose type is a typedef of a pointer is as deep as the
 * pointer it names, so 2.2 takes its address only for a parameter one
 * pointer deeper, as it does for a handle.
 */
import { describe, expect, it } from "vitest";

import CArgumentAddress from "../CArgumentAddress";
import type ICArgumentFacts from "../types/ICArgumentFacts";
import type ITypeAsRead from "../../../types/symbols/ITypeAsRead";

const queries = {
  isKnownStruct: (type: string) => type === "Point",
  isIntegerType: () => false,
  isFloatType: () => false,
};

/** A `PointRef held` argument for a parameter 1.4 reads as `parameterType` */
function formFor(
  parameterType: string,
  argType: string,
  argPointer: ITypeAsRead | null,
): ReturnType<typeof CArgumentAddress.formOf> {
  const facts: ICArgumentFacts = {
    param: { baseType: parameterType, isConst: false },
    filledByFormat: false,
    promotedHandle: false,
    argType,
    argPointer,
    declared: undefined,
    isArray: false,
    isHandleArrayElement: false,
    isHandleField: false,
  };
  return CArgumentAddress.formOf(facts, queries);
}

const POINT_REF = { type: "Point*", isConst: false };

describe("CArgumentAddress for a typedef of a pointer (#2541)", () => {
  it("passes such a value as itself where its pointer is the parameter", () => {
    expect(formFor("Point*", "PointRef", POINT_REF)).toBe("as-written");
  });

  it("passes its address to an out-parameter of it", () => {
    // `void point_away(PointRef* out)`, which 1.4 reads as `Point**`
    expect(formFor("Point**", "PointRef", POINT_REF)).toBe("address-of");
    // NEGATIVE CONTROL: read as a value, it is as shallow as a struct
    expect(formFor("Point**", "PointRef", null)).toBe("as-written");
  });

  it("still passes a struct by its address", () => {
    expect(formFor("Point*", "Point", null)).toBe("address-of");
  });
});
