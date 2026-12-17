/**
 * ADR-071: a parameter of a C function type is written as the pointer C
 * reads it as, and a read-only one is a `const` pointer. A `const` before the
 * type would qualify the function type itself, which C leaves undefined.
 */
import { describe, it, expect } from "vitest";
import FunctionTypeParameter from "../FunctionTypeParameter";

describe("FunctionTypeParameter", () => {
  it("puts a read-only parameter's const on the pointer", () => {
    expect(FunctionTypeParameter.spell("Handler", true, "handler")).toBe(
      "Handler *const handler",
    );
  });

  it("writes a writable parameter as the pointer alone", () => {
    expect(FunctionTypeParameter.spell("Handler", false, "handler")).toBe(
      "Handler *handler",
    );
  });

  it("names no parameter in a callback typedef", () => {
    expect(FunctionTypeParameter.spell("Handler", true, "")).toBe(
      "Handler *const",
    );
    expect(FunctionTypeParameter.spell("Handler", false, "")).toBe("Handler *");
  });
});
