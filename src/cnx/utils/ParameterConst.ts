/**
 * Whether a parameter's generated declaration carries `const` (ADR-071
 * Decision 7): a read-only one does, except a function pointer, whose copy
 * takes none. A function pointer is a callback written as its `_fp`
 * typedef or an `ISR` (cppcheck 2.13's MISRA addon misreports a `const ISR`
 * parameter as Rule 8.2), or a parameter of a C function type, which C reads
 * as a pointer to the function: a `const` there qualifies the function type
 * itself, which ISO C leaves undefined (C11 6.7.3p9). The prototype and the
 * `_fp` typedef read this one answer, so they cannot disagree: when each
 * derived its own, the typedef gained a `const` the prototype lacked (#1529)
 * or lost one it had (#1552).
 */
class ParameterConst {
  static isWritten(
    isReadOnly: boolean,
    typeName: string,
    isFunctionPointer: boolean,
  ): boolean {
    return isReadOnly && !isFunctionPointer && typeName !== "ISR";
  }
}

export default ParameterConst;
