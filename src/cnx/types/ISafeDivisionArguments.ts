/**
 * ADR-051's four arguments of a `safe_div` / `safe_mod` call, named by
 * position (#2739). Generic over what a pass holds for an argument: 2.1 an
 * expression, 2.3 a planned argument. `SafeDivision.argumentsOf` is the one
 * place that knows which position is which.
 */
interface ISafeDivisionArguments<T> {
  /** The variable the result is written to */
  readonly output: T;
  readonly numerator: T;
  readonly divisor: T;
  /** The value written when the divisor is zero */
  readonly defaultValue: T;
}

export default ISafeDivisionArguments;
