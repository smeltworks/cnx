/**
 * Unit tests for RegisterUtils.
 * Tests shared utilities for register assignment handlers.
 */

import { describe, expect, it } from "vitest";
import RegisterUtils from "../RegisterUtils";
import type IAssignmentContext from "../../../../../2-Plan/types/IAssignmentContext";

describe("RegisterUtils", () => {
  describe("storeWithoutRead", () => {
    const bit = { target: "R", offset: 3, width: 1, written: "3" };
    const field = { target: "R", offset: 4, width: 4, written: "ERR" };
    const constant = (text: string, folded: number) => ({
      text,
      folded,
      planned: null,
    });

    it("fills a write-1 member's other bits with 0", () => {
      expect(
        RegisterUtils.storeWithoutRead(
          "w1c",
          bit,
          constant("true", 1),
          "uint32_t",
        ),
      ).toBe("R = ((uint32_t)1U << 3);");
    });

    it("fills a w0c member's other bits with 1, under its note (ADR-072 Part 2)", () => {
      const written = RegisterUtils.storeWithoutRead(
        "w0c",
        bit,
        constant("false", 0),
        "uint32_t",
      );
      expect(written).toMatch(/^\/\* ADR-072 Part 2 .* \*\/\n/);
      expect(written.split("\n")[1]).toBe("R = ~((uint32_t)1U << 3);");
    });

    it("writes a w0c field's value with 1 in every bit outside it", () => {
      expect(
        RegisterUtils.storeWithoutRead(
          "w0c",
          field,
          constant("5U", 5),
          "uint32_t",
        ).split("\n")[1],
      ).toBe("R = ~((uint32_t)0xAU << 4);");
    });

    it("asserts the value is not the one the member ignores: E0872 owns it", () => {
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w1c",
          bit,
          constant("0x0", 0),
          undefined,
        ),
      ).toThrow("E0872 rejects");
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w0c",
          bit,
          constant("true", 1),
          undefined,
        ),
      ).toThrow("E0872 rejects");
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w0c",
          field,
          constant("0xF", 15),
          undefined,
        ),
      ).toThrow("E0872 rejects");
    });

    it("writes a runtime value as it is, whatever the mode ignores (#1775)", () => {
      const runtime = { text: "v", folded: undefined, planned: null };
      expect(
        RegisterUtils.storeWithoutRead("w1c", bit, runtime, "uint32_t"),
      ).toBe("R = ((uint32_t)(v ? 1U : 0U) << 3);");
      expect(
        RegisterUtils.storeWithoutRead("w0c", bit, runtime, "uint32_t").split(
          "\n",
        )[1],
      ).toBe("R = ~((uint32_t)(v ? 0U : 1U) << 3);");
    });

    it("refuses a member that is read-modify-written", () => {
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "rw",
          bit,
          constant("true", 1),
          undefined,
        ),
      ).toThrow("stored without a read");
    });
  });

  describe("writtenValue", () => {
    it("carries the value's C, its fold and 2.2's plan of it", () => {
      const planned = { kind: "planned" };
      const ctx = {
        generatedValue: "flags",
        foldValue: () => 5,
        plannedBitValue: planned,
      } as unknown as IAssignmentContext;

      expect(RegisterUtils.writtenValue(ctx)).toEqual({
        text: "flags",
        folded: 5,
        planned,
      });
    });
  });

  // Which ranges are one access is RegisterMmio's, tested beside it in 2.2
  describe("tryGenerateMMIO", () => {
    it("renders nothing when 2.2 planned no single access", () => {
      expect(RegisterUtils.tryGenerateMMIO(null, "0xFF").success).toBe(false);
    });

    // #2022: the address is 2.2's, read whole -- nothing is added to it here
    it.each([
      [
        "uint8_t",
        0x401b8000n,
        "0xFF",
        "*((volatile uint8_t*)(0x401B8000U)) = (0xFF);",
      ],
      [
        "uint16_t",
        0x401b8001n,
        "0xABCD",
        "*((volatile uint16_t*)(0x401B8001U)) = (0xABCD);",
      ],
      [
        "uint32_t",
        0x401b8000n,
        "0xDEADBEEF",
        "*((volatile uint32_t*)(0x401B8000U)) = (0xDEADBEEF);",
      ],
    ])(
      "writes through %s at the planned address %s",
      (cType, address, value, statement) => {
        const result = RegisterUtils.tryGenerateMMIO({ cType, address }, value);

        expect(result.success).toBe(true);
        expect(result.statement).toBe(statement);
      },
    );
  });
});
