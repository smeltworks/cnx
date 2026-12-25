/**
 * ADR-050: the `#if` guards of the IRQ wrappers' arms. The wrappers
 * (`InterruptMask.wrappers`) and the toolchain requirements' conditions both
 * read this one spelling (#1789 review: it was written three times).
 */
const IRQ_WRAPPER_GUARDS = {
  /**
   * ARM Cortex-M, bare metal or Arduino: PRIMASK through inline assembly.
   * PRIMASK and `cpsid i` are M-profile only (ADR-050 covers Cortex-M0
   * through M7), so the arm is the M profile of ARM's C Language
   * Extensions (`__ARM_ARCH_PROFILE`). `defined(__arm__) ||
   * defined(__ARM_ARCH)` also took AArch64 and 32-bit A/R-profile cores,
   * whose assembler rejects `MRS %0, primask` instead of the wrappers
   * stopping at their `#error`.
   */
  arm: "defined(__ARM_ARCH_PROFILE) && (__ARM_ARCH_PROFILE == 'M')",
  /** Inside the ARM arm: Arduino's noInterrupts() */
  arduino: "defined(ARDUINO)",
  /** AVR: avr-libc's SREG and cli() */
  avr: "defined(__AVR__)",
} as const;

export default IRQ_WRAPPER_GUARDS;
