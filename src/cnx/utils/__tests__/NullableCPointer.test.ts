import { describe, expect, it } from "vitest";
import NullableCPointer from "../NullableCPointer";

describe("NullableCPointer", () => {
  describe("hasPrefix", () => {
    it.each(["c_result", "c_file", "c_ptr", "c_1st"])("%s has it", (name) => {
      expect(NullableCPointer.hasPrefix(name)).toBe(true);
    });

    it.each(["result", "file", "c", "cresult", "C_file"])(
      "%s has not",
      (name) => {
        expect(NullableCPointer.hasPrefix(name)).toBe(false);
      },
    );
  });

  describe("isNullableType", () => {
    it.each(["FILE", "cstring", "char*", "void*", "struct tm*"])(
      "%s may be held by a c_ variable",
      (type) => {
        expect(NullableCPointer.isNullableType(type)).toBe(true);
      },
    );

    it.each(["u32", "i32", "f32", "bool", "tm", "Point"])(
      "%s may not",
      (type) => {
        expect(NullableCPointer.isNullableType(type)).toBe(false);
      },
    );
  });
});
