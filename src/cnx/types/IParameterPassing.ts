/** How C declares one cnx parameter, and so how a call passes it */
interface IParameterPassing {
  /** The C parameter is the value itself: no `*` or `&` is added */
  readonly byValue: boolean;
  /** #895: a C callback typedef takes it through a pointer, so `T*` in C++ too */
  readonly typedefPointer: boolean;
  /**
   * A by-reference parameter that is `T*` in C++ as well as in C, where a
   * reference would be wrong: a C callback typedef takes it through a pointer
   * (#895), or it is a register's layout (ADR-072). A call reads it to pass
   * the argument by address in C++ too (#2140).
   */
  readonly cppPointer: boolean;
  /** #895: the typedef's `const` */
  readonly typedefConst: boolean;
  /**
   * What a call writes for the argument. An opaque handle is a pointer
   * parameter whose argument is the handle's own value (ADR-030 / #1722).
   */
  readonly argument: "value" | "reference";
}

export default IParameterPassing;
