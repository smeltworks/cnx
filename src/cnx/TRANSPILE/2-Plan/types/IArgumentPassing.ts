/**
 * How 2.3 passes a call's argument, which 2.2 plans the type it is written
 * against from (#1991)
 */
interface IArgumentPassing {
  /** The parameter it binds to, when the callee declares one */
  readonly param:
    | {
        readonly baseType: string;
        readonly isArray?: boolean;
        /** ADR-071: a parameter the callee does not write (not `mut`) */
        readonly isConst: boolean;
        /** A C array parameter's sizes, leading first (#1498 review) */
        readonly arrayDimensions?: ReadonlyArray<number | string>;
      }
    | undefined;
  /** To a C function, by value, or by reference */
  readonly mode: "c" | "value" | "reference";
  /**
   * Meaningful only when `mode` is "reference": the parameter is a pointer the
   * argument is passed to by its address -- in C, and in C++ where a C
   * callback typedef takes it through one (#895, #2140) -- and not an array
   * or string the argument decays to (#2574). Otherwise C++ binds it to a
   * reference. False for a C function and when there is no signature.
   */
  readonly pointer: boolean;
}

export default IArgumentPassing;
