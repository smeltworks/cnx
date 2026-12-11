/**
 * Unit tests for RegisterUtils.
 * Tests shared utilities for register assignment handlers.
 */

import { beforeEach, describe, expect, it } from "vitest";
import RegisterUtils from "../RegisterUtils";
import type IAssignmentContext from "../../../../../2-Plan/types/IAssignmentContext";
import type TPlannedBitValue from "../../../../../../types/TPlannedBitValue";

describe("RegisterUtils", () => {
  describe("storeWithoutRead", () => {
    // The notes a store hands over to the statement that places them
    let notes: string[] = [];
    const annotate = (note: string): void => {
      notes.push(note);
    };
    beforeEach(() => {
      notes = [];
    });
    const bit = {
      target: "R",
      offset: 3,
      width: 1,
      written: "3",
      oneBit: true,
      memoryAccess: null,
      storageWidth: 32,
    };
    const field = {
      target: "R",
      offset: 4,
      width: 4,
      written: "ERR",
      oneBit: false,
      memoryAccess: null,
      storageWidth: 32,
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
          annotate,
        ),
      ).toBe("R = ((uint32_t)1U << 3);");
      // Only a w0c store carries the ADR-072 Part 2 note
      expect(notes).toEqual([]);
    });

    it("hands over the C11 note when a w0c value narrower than 32 bits is widened", () => {
      const written = RegisterUtils.storeWithoutRead(
        "w0c",
        { ...field, storageWidth: 8 },
        { text: "a ^ b", folded: undefined, planned: null },
        "uint8_t",
        annotate,
      );
      expect(written).toBe(
        "R = (uint8_t)(~((~(uint32_t)(a ^ b) & 0xFU) << 4));",
      );
      expect(notes).toHaveLength(2);
      expect(notes[1]).toMatch(
        /^\/\* C11 6\.3\.1\.1p2, C\+\+ \[conv\.prom\]: /,
      );
      // A 32-bit member is not widened: the ADR-072 note alone
      notes = [];
      RegisterUtils.storeWithoutRead(
        "w0c",
        field,
        { text: "a ^ b", folded: undefined, planned: null },
        "uint32_t",
        annotate,
      );
      expect(notes).toHaveLength(1);
    });

    it("hands over Rule 10.8's note when a w0c bit of a 16-bit member is inverted in uint32_t", () => {
      const written = RegisterUtils.storeWithoutRead(
        "w0c",
        { ...bit, storageWidth: 16 },
        constant("false", 0),
        "uint16_t",
        annotate,
      );
      expect(written).toBe("R = (uint16_t)(~((uint32_t)1U << 3));");
      expect(notes).toHaveLength(2);
      expect(notes[1]).toMatch(/^\/\* MISRA C:2012 Rule 10\.8: /);
    });

    it("fills a w0c member's other bits with 1, and hands over its note (ADR-072 Part 2)", () => {
      const written = RegisterUtils.storeWithoutRead(
        "w0c",
        bit,
        constant("false", 0),
        "uint32_t",
        annotate,
      );
      // The note is composed once and handed over, never joined to the code
      expect(notes).toHaveLength(1);
      expect(notes[0]).toMatch(/^\/\* ADR-072 Part 2 \/ Issue #2588: .+ \*\/$/);
      expect(notes[0].slice(2, -2)).not.toContain("/*");
      expect(written).toBe("R = ~((uint32_t)1U << 3);");
    });

    it("writes a w0c field's value with 1 in every bit outside it", () => {
      expect(
        RegisterUtils.storeWithoutRead(
          "w0c",
          field,
          constant("5U", 5, { kind: "fits" }),
          "uint32_t",
          annotate,
        ),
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
          annotate,
        ),
      ).toBe("R = ~((~((uint32_t)v & (uint32_t)0x3U) & (uint32_t)0xFU) << 4);");
    });

    it("rejects any nonzero value on one w0c bit, as C's truth stores it", () => {
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w0c",
          bit,
          constant("2U", 2),
          undefined,
          annotate,
        ),
      ).toThrow("E0872 rejects");
    });

    it("judges a runtime width at the member's storage, as 2.1 does", () => {
      // 32 ones fill every width written into a u32, not into a u64 (third
      // review of #2604)
      // The storage width is `BitmapFieldStep.storageWidth`'s, the answer
      // E0872 reads, never derived again from the C type
      const runtime = {
        ...field,
        offset: 0,
        width: { text: "w", folded: undefined },
        written: "0, w",
      };
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w0c",
          { ...runtime, storageWidth: 32 },
          constant("0xFFFFFFFFU", 0xffffffff),
          "uint64_t",
          annotate,
        ),
      ).toThrow("E0872 rejects");
      expect(
        RegisterUtils.storeWithoutRead(
          "w0c",
          { ...runtime, storageWidth: 64 },
          constant("0xFFFFFFFFU", 0xffffffff),
          "uint32_t",
          annotate,
        ),
      ).toContain("R = ~(");
    });

    it("asserts before the narrower memory access 2.2 planned (#187)", () => {
      const byte = {
        target: "B__DR",
        offset: "8U",
        width: 8,
        written: "8, 8",
        oneBit: false,
        memoryAccess: { cType: "uint8_t", address: 0x40000001n },
        storageWidth: 32,
      };
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "wo",
          byte,
          constant("0x00U", 0, { kind: "fits" }),
          "uint32_t",
          annotate,
        ),
      ).toThrow("E0872 rejects");
      expect(
        RegisterUtils.storeWithoutRead(
          "wo",
          byte,
          constant("0x12U", 0x12, { kind: "fits" }),
          "uint32_t",
          annotate,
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
          annotate,
        ),
      ).toThrow("E0872 rejects");
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w0c",
          bit,
          constant("true", 1),
          undefined,
          annotate,
        ),
      ).toThrow("E0872 rejects");
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "w0c",
          field,
          constant("0xF", 15),
          undefined,
          annotate,
        ),
      ).toThrow("E0872 rejects");
    });

    it("writes a runtime value as it is, whatever the mode ignores (#1775)", () => {
      const runtime = {
        text: "v",
        folded: undefined,
        planned: null,
      };
      expect(
        RegisterUtils.storeWithoutRead(
          "w1c",
          bit,
          runtime,
          "uint32_t",
          annotate,
        ),
      ).toBe("R = ((uint32_t)(v ? 1U : 0U) << 3);");
      expect(
        RegisterUtils.storeWithoutRead(
          "w0c",
          bit,
          runtime,
          "uint32_t",
          annotate,
        ),
      ).toBe("R = ~((uint32_t)(v ? 0U : 1U) << 3);");
    });

    it("refuses a member that is read-modify-written", () => {
      expect(() =>
        RegisterUtils.storeWithoutRead(
          "rw",
          bit,
          constant("true", 1),
          undefined,
          annotate,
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
