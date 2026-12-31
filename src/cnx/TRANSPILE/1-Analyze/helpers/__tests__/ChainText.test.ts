/** ADR-030: a chain of declarations as a diagnostic says it */
import { describe, expect, it } from "vitest";
import ChainText from "../ChainText";

describe("ChainText", () => {
  it("says two names with the verb between them", () => {
    expect(ChainText.of(["S.A", "S.A"], "holds")).toBe("'S.A' holds 'S.A'");
  });

  it("says each further name as what the one before it does", () => {
    expect(ChainText.of(["S.A", "S.B", "S.C", "S.A"], "is declared from")).toBe(
      "'S.A' is declared from 'S.B', which is declared from 'S.C', which is declared from 'S.A'",
    );
  });
});
