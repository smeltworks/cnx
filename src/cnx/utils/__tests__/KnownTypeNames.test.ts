/**
 * The type names a generated header neither forward-declares nor carries
 * the source's C includes for: cnx's own built-ins, and the C types the
 * language knows by name.
 */
import { describe, it, expect } from "vitest";
import KnownTypeNames from "../KnownTypeNames";

describe("KnownTypeNames.isKnown", () => {
  it.each(["u8", "i32", "f32", "bool", "string<8>", "string"])(
    "knows %s, a cnx built-in",
    (name) => {
      expect(KnownTypeNames.isKnown(name)).toBe(true);
    },
  );

  it.each(["uint8_t", "uint_fast8_t", "size_t", "unsigned int"])(
    "knows %s, a C type the language knows by name",
    (name) => {
      expect(KnownTypeNames.isKnown(name)).toBe(true);
    },
  );

  // `constructor`: a name every object has (#1609)
  it.each(["time_t", "FILE", "Cfg", "strings", "string<>", "", "constructor"])(
    "does not know %s",
    (name) => {
      expect(KnownTypeNames.isKnown(name)).toBe(false);
    },
  );
});
