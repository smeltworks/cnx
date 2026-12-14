import { describe, expect, it } from "vitest";

import CPointerParameter from "../CPointerParameter";

const param = (type: string, isConst = false) => ({
  name: "p",
  type,
  isConst,
  isArray: false,
});

describe("CPointerParameter (#1977)", () => {
  it("reads what a one-pointer parameter points to, without qualifiers", () => {
    expect(CPointerParameter.pointee("const uint8_t*")).toBe("uint8_t");
    expect(CPointerParameter.pointee("volatile const R *")).toBe("R");
    expect(CPointerParameter.pointee("void*")).toBe("void");
  });

  it("asks nothing of a value or a pointer to a pointer", () => {
    expect(CPointerParameter.pointee("uint32_t")).toBeNull();
    expect(CPointerParameter.pointee("Dev**")).toBeNull();
    expect(CPointerParameter.pointee(undefined)).toBeNull();
  });

  it("knows a parameter that points to const, however the const is recorded", () => {
    expect(CPointerParameter.pointsToConst(param("const uint8_t*"))).toBe(true);
    expect(CPointerParameter.pointsToConst(param("uint8_t*", true))).toBe(true);
    expect(CPointerParameter.pointsToConst(param("uint8_t*"))).toBe(false);
  });

  it("reads a parameter as the pointer its typedef names (#2541)", () => {
    // `const bytes_t`: a const pointer to bytes that are not const
    const throughTypedef = {
      ...param("bytes_t", true),
      spelledPointer: { type: "uint8_t*", isConst: false },
    };
    expect(CPointerParameter.asRead(throughTypedef)).toEqual({
      type: "uint8_t*",
      isConst: false,
    });
    expect(CPointerParameter.spelledAsRead(throughTypedef)).toBe("uint8_t*");
    expect(CPointerParameter.pointeeOf(throughTypedef)).toBe("uint8_t");
    expect(CPointerParameter.pointsToConst(throughTypedef)).toBe(false);
    expect(CPointerParameter.writesThrough(throughTypedef)).toBe(true);
    // A parameter that spells its type is read as it is written
    expect(CPointerParameter.asRead(param("uint8_t*", true))).toEqual({
      type: "uint8_t*",
      isConst: true,
    });
    expect(CPointerParameter.spelledAsRead(param("uint8_t*", true))).toBe(
      "const uint8_t*",
    );
  });

  it("reaches no object through a pointer to a function (#2541)", () => {
    // `char* (*make)(void)`: `type` is what `make` returns
    const make = { ...param("char*"), isFunctionPointer: true };
    expect(CPointerParameter.pointeeOf(make)).toBeNull();
    expect(CPointerParameter.writesThrough(make)).toBe(false);
    expect(CPointerParameter.storesThroughLast(make)).toBe(false);
    expect(CPointerParameter.pointsToConst(make)).toBe(true);
    // `char** (*list)(void)`: both `*`s are the return's, so no pointer is
    // stored through `list`
    const list = { ...param("char**"), isFunctionPointer: true };
    expect(CPointerParameter.storesThroughLast(list)).toBe(false);
    // Its return is still the type 2.2 and a C landing read
    expect(CPointerParameter.asRead(make)).toEqual({
      type: "char*",
      isConst: false,
    });
  });

  it("writes through a C++ reference that is not const (#2062)", () => {
    const ref = (isConst: boolean) => ({
      ...param("int32_t", isConst),
      isReference: true,
    });
    expect(CPointerParameter.writesThrough(ref(false))).toBe(true);
    expect(CPointerParameter.writesThrough(ref(true))).toBe(false);
    expect(CPointerParameter.writesThrough(param("int32_t"))).toBe(false);
  });
});
