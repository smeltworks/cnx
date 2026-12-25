/**
 * How a C callback type takes one parameter of the cnx function wired to it
 * (#895, ADR-071), as C reads both: every typedef followed, an array as the
 * pointer C adjusts it to (C11 6.7.6.3p7), a function as its pointer
 * (6.7.6.3p8). `uint8_t data[4]`, `uint8_t *data` and a `quad_t data` declared
 * `typedef uint8_t quad_t[4]` take a `u8[4]` alike.
 */
interface ICallbackParameterTaking {
  /**
   * - `pointer`, `pointer to const`: a pointer to the parameter's value, whose
   *   `mut` the pointer's `const` decides
   * - `value`: a copy. A `TaskHandle_t` parameter is one where C takes a
   *   `TaskHandle_t`, though that names a pointer: the pointer is the value
   * - `function`: a pointer to a function, which is a value too (ADR-029)
   */
  readonly by: "pointer" | "pointer to const" | "value" | "function";

  /** The C type it takes, `uint32_t`; null for a declarator cnx reads none from */
  readonly type: string | null;
}

export default ICallbackParameterTaking;
