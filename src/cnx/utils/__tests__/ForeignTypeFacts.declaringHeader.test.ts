/**
 * The system header that declares each C type the language knows by name:
 * the one list `CTypeIncludes` includes headers from and a header's forward
 * declarations skip.
 */
import { describe, it, expect } from "vitest";
import ForeignTypeFacts from "../ForeignTypeFacts";

describe("ForeignTypeFacts.declaringHeader", () => {
  it.each([
    ["uint8_t", "stdint"],
    ["int_least16_t", "stdint"],
    ["uint_fast8_t", "stdint"],
    ["intmax_t", "stdint"],
    ["intptr_t", "stdint"],
    ["uintptr_t", "stdint"],
    ["size_t", "stddef"],
    ["ptrdiff_t", "stddef"],
    ["bool", "stdbool"],
  ])("%s is declared by <%s.h>", (type, header) => {
    expect(ForeignTypeFacts.declaringHeader(type)).toBe(header);
  });

  // C's own spellings are known, and no header declares them
  it.each(["int", "unsigned char", "long long", "char", "_Bool", "double"])(
    "%s needs no header",
    (type) => {
      expect(ForeignTypeFacts.declaringHeader(type)).toBeNull();
    },
  );

  it.each(["Cfg", "hw_bytes_t", "uint8_t_wrapper", "time_t", "FILE"])(
    "%s is not a name the language knows",
    (type) => {
      expect(ForeignTypeFacts.declaringHeader(type)).toBeUndefined();
    },
  );
});

describe("ForeignTypeFacts.isKnownSpelling", () => {
  it.each(["uint32_t", "uint_fast16_t", "size_t", "bool", "int", "float"])(
    "%s is known",
    (type) => {
      expect(ForeignTypeFacts.isKnownSpelling(type)).toBe(true);
    },
  );

  it.each(["Cfg", "time_t", "FILE", ""])("'%s' is not", (type) => {
    expect(ForeignTypeFacts.isKnownSpelling(type)).toBe(false);
  });
});
