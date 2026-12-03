/**
 * Unit tests for RegisterUtils.
 * Tests shared utilities for register assignment handlers.
 */

import { describe, expect, it } from "vitest";
import RegisterUtils from "../RegisterUtils";

describe("RegisterUtils", () => {
  describe("isWriteOnlyRegister", () => {
    it("returns true for 'wo' (write-only)", () => {
      expect(RegisterUtils.isWriteOnlyRegister("wo")).toBe(true);
    });

    it("returns true for 'w1s' (write-1-to-set)", () => {
      expect(RegisterUtils.isWriteOnlyRegister("w1s")).toBe(true);
    });

    it("returns true for 'w1c' (write-1-to-clear)", () => {
      expect(RegisterUtils.isWriteOnlyRegister("w1c")).toBe(true);
    });

    it("returns false for 'rw' (read-write)", () => {
      expect(RegisterUtils.isWriteOnlyRegister("rw")).toBe(false);
    });

    it("returns false for 'ro' (read-only)", () => {
      expect(RegisterUtils.isWriteOnlyRegister("ro")).toBe(false);
    });

    it("returns false for undefined", () => {
      expect(RegisterUtils.isWriteOnlyRegister(undefined)).toBe(false);
    });

    it("returns false for empty string", () => {
      expect(RegisterUtils.isWriteOnlyRegister("")).toBe(false);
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
