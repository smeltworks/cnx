/** A C spelling of a pointer to a function, `R (*)(P)`, read */
interface IFunctionPointerSpelling {
  /** What calling it gives: `char*` for `char* (*)(void)` */
  readonly result: string;
  /** The parameter list with its parentheses: `(int32_t, int32_t)` */
  readonly parameters: string;
}

export default IFunctionPointerSpelling;
