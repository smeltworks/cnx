import { describe, it, expect } from "vitest";
import LengthSubject from "../LengthSubject";
import type IChainStep from "../../types/IChainStep";
import type IOperandType from "../../types/IOperandType";

describe("LengthSubject.of", () => {
  const typed = { typeName: "u8", dimensions: [], category: "unsigned" };
  const step = (beforeIsBitField: boolean) =>
    ({
      before: typed as unknown as IOperandType,
      beforeNamesType: false,
      beforeIsBitField,
      subscriptRejection: null,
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
