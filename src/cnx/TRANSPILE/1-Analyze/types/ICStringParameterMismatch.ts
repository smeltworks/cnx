/**
 * A `cstring` parameter, or an array of them, whose C type is certainly not
 * the one a C function pointer takes there, as E0879 names it (ADR-046)
 */
interface ICStringParameterMismatch {
  readonly name: string;
  readonly isArray: boolean;
  /** Its own C type: `const char*`, or an array's `const char* const*` */
  readonly own: string;
  /** The C type the function pointer takes there */
  readonly taken: string;
}

export default ICStringParameterMismatch;
