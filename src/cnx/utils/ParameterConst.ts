import ISR_TYPE_NAME from "./constants/ISR_TYPE_NAME";

/**
 * Whether a parameter's generated declaration carries `const` (ADR-071
 * Decision 7): a read-only one does, except a function pointer, whose copy
 * takes none. A function pointer is a callback written as its `_fp`
 * typedef or an `ISR` (cppcheck 2.13's MISRA addon misreports a `const ISR`
 * parameter as Rule 8.2). A parameter of a C function type is no exception:
 * `FunctionTypeParameter` places its `const` on the pointer. The prototype and
 * the `_fp` typedef read this one answer, so they cannot disagree: when each
 * derived its own, the typedef gained a `const` the prototype lacked (#1529)
 * or lost one it had (#1552).
 */
class ParameterConst {
  static isWritten(
    isReadOnly: boolean,
    typeName: string,
    isFunctionPointer: boolean,
  ): boolean {
    return isReadOnly && !isFunctionPointer && typeName !== ISR_TYPE_NAME;
  }
}

export default ParameterConst;
