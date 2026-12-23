/**
 * #2622: C takes a read-only bitmap parameter through a pointer to the
 * bitmap. 2.2 passes an object of the bitmap's own type at its address, and
 * writes any other value whole into a compound literal of the bitmap
 * (ADR-034), reading the one type check's verdict (#1498) rather than
 * comparing types itself. C++ binds a `const` reference, so its form is
 * unchanged.
 */
import { describe, it, expect } from "vitest";
import ProgramGeneration from "./ProgramGeneration";
import type TArgumentForm from "../../../../cnx/TRANSPILE/2-Plan/types/TArgumentForm";

const SOURCE = [
  "bitmap8 Flags {",
  "  LOW[4],",
  "  HIGH[4]",
  "}",
  "struct Holder {",
  "  Flags flags;",
  "  u8 narrow;",
  "}",
  "struct Pair {",
  "  u8 a;",
  "}",
  "u8 take(Flags value) {",
  "  return value;",
  "}",
  "u8 takeAll(Flags[2] values) {",
  "  return values[0];",
  "}",
  "void setFlags(mut Flags value) {",
  "  value <- 1;",
  "}",
  "u8 takePair(Pair pair) {",
  "  return pair.a;",
  "}",
  "void f(u8 narrow) {",
  "  Flags own <- 0;",
  "  mut Flags writable <- 0;",
  "  Holder holder <- { flags: 0, narrow: 3 };",
  "  Flags[2] all <- [0, 1];",
  "  u8[2] bytes <- [0, 1];",
  "  mut u8 counter <- 0;",
  "  Pair pair <- { a: 1 };",
  "  u8 a <- take(own);",
  "  u8 b <- take((own));",
  "  u8 c <- take(holder.flags);",
  "  u8 d <- take(narrow);",
  "  u8 e <- take(holder.narrow);",
  "  u8 g <- take(7);",
  "  u8 h <- takeAll(all);",
  "  setFlags(writable);",
  "  u8 k <- takePair(pair);",
  "  u8 m <- takeAll(bytes);",
  "  setFlags(counter);",
  "  u8 n <- takePair({ a: 1 });",
  "}",
];

/** 2.2's form for each argument, keyed by the argument as it is written */
function argumentForms(cppMode: boolean): Map<string, TArgumentForm | null> {
  const plan = ProgramGeneration.planSource(SOURCE.join("\n"), cppMode);
  const forms = new Map<string, TArgumentForm | null>();
  for (const [expression, argument] of plan.arguments) {
    const span = expression.span;
    const text = SOURCE[span.line - 1].slice(span.column, span.endColumn);
    forms.set(text, argument.form);
  }
  return forms;
}

describe("2.2 plans a C bitmap parameter's argument (#2622)", () => {
  const forms = argumentForms(false);
  const copy = { kind: "rvalue", compoundLiteral: "Flags" };

  it("passes an object of the bitmap's own type at its address", () => {
    expect(forms.get("own")).toEqual({ kind: "identifier", address: true });
    expect(forms.get("(own)")).toEqual({ kind: "identifier", address: true });
    expect(forms.get("holder.flags")).toEqual({
      kind: "lvalue",
      cast: null,
      address: true,
    });
  });

  it("writes any other value whole into a copy of the bitmap", () => {
    expect(forms.get("narrow")).toEqual(copy);
    expect(forms.get("holder.narrow")).toEqual(copy);
    expect(forms.get("7")).toEqual(copy);
  });

  it("leaves an array, a `mut` and a struct parameter's argument as it was", () => {
    expect(forms.get("all")).toEqual({ kind: "identifier", address: false });
    expect(forms.get("writable")).toEqual({
      kind: "identifier",
      address: true,
    });
    expect(forms.get("pair")).toEqual({ kind: "identifier", address: true });
  });

  // Each value is of another type than its parameter's, so only the rule's
  // own conditions keep it from a copy
  it("copies no array's element, no `mut` parameter's and no struct's", () => {
    // An array decays to a pointer to its first element
    expect(forms.get("bytes")).toEqual({ kind: "identifier", address: false });
    // A copy would take the callee's write; whether the argument is accepted
    // is 2.1's (#2794)
    expect(forms.get("counter")).toEqual({
      kind: "identifier",
      address: true,
    });
    // A struct literal is already a compound literal (#1530)
    expect(forms.get("{ a: 1 }")).toEqual({ kind: "literal-address" });
  });
});

describe("2.2 leaves a C++ bitmap parameter's argument to its reference", () => {
  const forms = argumentForms(true);

  it("binds each argument as it stands", () => {
    expect(forms.get("own")).toEqual({ kind: "identifier", address: false });
    expect(forms.get("narrow")).toEqual({ kind: "identifier", address: false });
    expect(forms.get("7")).toEqual({ kind: "rvalue", compoundLiteral: null });
  });
});
