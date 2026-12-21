import ISR_TYPE_NAME from "../../utils/constants/ISR_TYPE_NAME";

/**
 * Type names that are spelled as a bare identifier but are built into the
 * language, so they reach `userType` in the grammar without ever being
 * declared. Each maps to the code for a header that declares the same name
 * in a file that writes it (#1498), which is owned by the built-in's ADR:
 *
 * - `ISR`     — ADR-040, lowered to `typedef void (*ISR)(void)`. A header's
 *   `ISR` conflicts with that typedef in C (E0979)
 * - `cstring` — ADR-046, lowered to `char*` for C library interop. A header's
 *   `cstring` silently replaces it (E0980)
 *
 * These must not be reported as undefined types (E0426) or undefined values
 * (E0427): they are defined by the language, just not by the program.
 */
const BUILTIN_TYPE_NAMES: ReadonlyMap<string, "E0979" | "E0980"> = new Map([
  [ISR_TYPE_NAME, "E0979"],
  ["cstring", "E0980"],
]);

export default BUILTIN_TYPE_NAMES;
