/**
 * RegisterUtils
 * Shared utilities for register assignment handlers.
 *
 * Extracted from AccessPatternHandlers.ts and RegisterHandlers.ts to reduce duplication.
 */
import RegisterAccessMode from "../../../../../utils/RegisterAccessMode";
import RegisterAddress from "../../../../../utils/RegisterAddress";
import type IPlannedRegisterAccess from "../../../../2-Plan/types/IPlannedRegisterAccess";

/** Result from MMIO optimization attempt */
interface IOptimizationResult {
  success: boolean;
  statement?: string;
}

/**
 * Utilities for register access patterns
 */
class RegisterUtils {
  /**
   * Try to generate MMIO-optimized memory access for byte-aligned writes.
   * Returns success: true with statement if optimization applicable, false otherwise.
   */
  static tryGenerateMMIO(
    planned: IPlannedRegisterAccess | null,
    value: string,
  ): IOptimizationResult {
    // 2.2 decided which writes are one memory access, through what, and at
    // which address (#1991, #2022)
    if (planned === null) return { success: false };

    // The same renderer the register macro uses (ADR-072)
    const address = RegisterAddress.render(planned.address);

    return {
      success: true,
      statement: `*((volatile ${planned.cType}*)(${address})) = (${value});`,
    };
  }
  /**
   * Check if register is write-only based on access modifier.
   *
   * Write-only registers include:
   * - 'wo': Write-only
   * - 'w1s': Write-1-to-set
   * - 'w1c': Write-1-to-clear
   */
  static isWriteOnlyRegister(accessMod: string | undefined): boolean {
    return RegisterAccessMode.isWriteOne(accessMod);
  }
}

export default RegisterUtils;
