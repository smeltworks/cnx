/**
 * ADR-004: 2.2's decision for one byte-aligned write to a write-only register
 * member's bit range that is a single memory access
 */
interface IPlannedRegisterAccess {
  /** The `uintN_t` the range is written through */
  readonly cType: string;
  /**
   * The byte the access starts at: the member's address as 1.4 settled it,
   * plus the range's start in bytes (#2022)
   */
  readonly address: bigint;
}

export default IPlannedRegisterAccess;
