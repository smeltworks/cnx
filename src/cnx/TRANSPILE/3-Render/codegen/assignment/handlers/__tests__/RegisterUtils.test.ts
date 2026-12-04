/**
 * Unit tests for RegisterUtils.
 * Tests shared utilities for register assignment handlers.
 */

import { describe, expect, it } from "vitest";
import RegisterUtils from "../RegisterUtils";
import type IAssignmentContext from "../../../../../2-Plan/types/IAssignmentContext";
import type TPlannedBitValue from "../../../../../../types/TPlannedBitValue";

describe("RegisterUtils", () => {
  describe("storeWithoutRead", () => {
    const bit = {
      target: "R",
      offset: 3,
      width: 1,
      written: "3",
      oneBit: true,
      memoryAccess: null,
    };
    const field = {
      target: "R",
      offset: 4,
      width: 4,
      written: "ERR",
      oneBit: false,
      memoryAccess: null,
    };
    const constant = (
      text: string,
      folded: number,
      planned: TPlannedBitValue | null = null,
    ) => ({ text, folded, planned });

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
          constant("5U", 5, { kind: "fits" }),
          "uint32_t",
        ).split("\n")[1],
      ).toBe("R = ~((uint32_t)0xAU << 4);");
    });

    it("masks a w0c field's value as 2.2 planned it: a narrower range at its own width", () => {
      const narrower = {
        text: "v",
        folded: undefined,
        planned: { kind: "range", op: null, width: 2 },
      } as unknown as Parameters<typeof RegisterUtils.storeWithoutRead>[2];
      expect(
        RegisterUtils.storeWithoutRead(
          "w0c",
          field,
          narrower,
          "uint32_t",
        ).split("\n")[1],
      ).toBe("R = ~((~(v & (uint32_t)0x3U) & (uint32_t)0xFU) << 4);");
    });

    it("rejects any nonzero value on one w0c bit, as C's truth stores it", () => {
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w0c",
          bit,
          constant("2U", 2),
          undefined,
        ),
      ).toThrow("E0872 rejects");
    });

    it("asserts before the narrower memory access 2.2 planned (#187)", () => {
      const byte = {
        target: "B__DR",
        offset: "8U",
        width: 8,
        written: "8, 8",
        oneBit: false,
        memoryAccess: { cType: "uint8_t", address: 0x40000001n },
      };
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "wo",
          byte,
          constant("0x00U", 0, { kind: "fits" }),
          "uint32_t",
        ),
      ).toThrow("E0872 rejects");
      expect(
        RegisterUtils.storeWithoutRead(
          "wo",
          byte,
          constant("0x12U", 0x12, { kind: "fits" }),
          "uint32_t",
        ),
      ).toBe("*((volatile uint8_t*)(0x40000001U)) = (0x12U);");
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
