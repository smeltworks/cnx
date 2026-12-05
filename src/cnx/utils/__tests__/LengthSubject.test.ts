import { describe, it, expect } from "vitest";
import LengthSubject from "../LengthSubject";
import type IChainStep from "../../types/IChainStep";
import type IOperandType from "../../types/IOperandType";
import type TExpression from "../../types/syntax/TExpression";

const member = (name: string) => ({ kind: "member", name });
const identifier = (name: string) =>
  ({ kind: "identifier", name }) as unknown as TExpression;

// #2583 review: how E0867 names a bit-field -- the chain before the property
describe("LengthSubject.chainSpelling", () => {
  it("spells a chain of fields without its last op", () => {
    expect(
      LengthSubject.chainSpelling(identifier("s"), [
        member("MODE"),
        member("memory_byte_length"),
      ]),
    ).toBe("s.MODE");
    expect(
      LengthSubject.chainSpelling(
        { kind: "root", root: "this" } as unknown as TExpression,
        [member("flags"), member("on"), member("memory_bit_length")],
      ),
    ).toBe("this.flags.on");
  });

  it("spells nothing past a subscript, a call or another primary", () => {
    expect(
      LengthSubject.chainSpelling(identifier("bank"), [
        { kind: "subscript" },
        member("MODE"),
        member("memory_byte_length"),
      ]),
    ).toBeUndefined();
    expect(
      LengthSubject.chainSpelling(
        { kind: "literal" } as unknown as TExpression,
        [member("memory_byte_length")],
      ),
    ).toBeUndefined();
  });
});

describe("LengthSubject.of", () => {
  const typed = { typeName: "u8", dimensions: [], category: "unsigned" };
  const step = (beforeIsBitField: boolean) =>
    ({
      before: typed as unknown as IOperandType,
      beforeNamesType: false,
      beforeIsBitField,
    }) as IChainStep;

  it("carries the field's name only for a bit-field", () => {
    expect(LengthSubject.of(step(true), () => false, "s.MODE")?.fieldName).toBe(
      "s.MODE",
    );
    expect(
      LengthSubject.of(step(false), () => false, "s.n")?.fieldName,
    ).toBeUndefined();
  });
});
