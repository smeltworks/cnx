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

  it("writes the argument a pointer to a pointer is handed (#2745)", () => {
    // `Device**`: the callee may store a new `Device*` in the handle
    expect(CPointerParameter.writesArgument(param("Device**"))).toBe(true);
    // `const char**`: a new string, though not the characters
    expect(CPointerParameter.writesArgument(param("char**", true))).toBe(true);
    expect(CPointerParameter.writesThrough(param("char**", true))).toBe(false);
    // `Point* const*`: not the pointer, but the Point it points to
    expect(CPointerParameter.writesArgument(param("Point* const*"))).toBe(true);
    expect(CPointerParameter.writesThrough(param("Point* const*"))).toBe(true);
    // `const Point* const*`: neither
    expect(CPointerParameter.writesArgument(param("Point* const*", true))).toBe(
      false,
    );
    // A pointer to an object: what it points to, as before
    expect(CPointerParameter.writesArgument(param("uint8_t*"))).toBe(true);
    expect(CPointerParameter.writesArgument(param("uint8_t*", true))).toBe(
      false,
    );
    // `char** (*list)(void)`: no object
    const list = { ...param("char**"), isFunctionPointer: true };
    expect(CPointerParameter.writesArgument(list)).toBe(false);
  });

  it("spells a pointer to a pointer nothing is written through (#2745)", () => {
    expect(CPointerParameter.constSpelled(param("Device**"))).toBe(
      "const Device* const*",
    );
    expect(CPointerParameter.constSpelled(param("char**", true))).toBe(
      "const char* const*",
    );
    expect(CPointerParameter.constSpelled(param("uint8_t***"))).toBe(
      "const uint8_t* const* const*",
    );
    expect(CPointerParameter.constSpelled(param("uint8_t*"))).toBe(
      "const uint8_t*",
    );
    expect(CPointerParameter.constSpelled(param("struct Point*"))).toBe(
      "const struct Point*",
    );
    // `volatile uint8_t** buffers`: what it points to stays volatile
    const buffers = { ...param("uint8_t**"), isVolatile: true };
    expect(CPointerParameter.constSpelled(buffers)).toBe(
      "const volatile uint8_t* const*",
    );
    const buffer = { ...param("uint8_t*"), isVolatile: true };
    expect(CPointerParameter.constSpelled(buffer)).toBe(
      "const volatile uint8_t*",
    );
    // A typedef that spells it: `typedef volatile uint8_t* volatile_bytes_t`
    const throughTypedef = {
      ...param("volatile_bytes_t"),
      spelledPointer: { type: "volatile uint8_t*", isConst: false },
    };
    expect(CPointerParameter.constSpelled(throughTypedef)).toBe(
      "const volatile uint8_t*",
    );
    expect(CPointerParameter.constSpelled(param("uint8_t"))).toBeNull();
    const list = { ...param("char**"), isFunctionPointer: true };
    expect(CPointerParameter.constSpelled(list)).toBeNull();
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
