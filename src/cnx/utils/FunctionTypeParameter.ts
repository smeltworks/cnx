/**
 * How a parameter of a C function type is written (`typedef uint8_t
 * Handler(int32_t);`, then `void keep(Handler handler)`). C reads such a
 * parameter as a pointer to the function (C11 6.7.6.3p8), so it is written as
 * that pointer, and a read-only one is a `const` pointer, `Handler *const
 * handler`, as every other read-only parameter is `const` (ADR-071). A
 * `const` before the type would qualify the function type itself, which C
 * leaves undefined (C11 6.7.3p9).
 *
 * The prototype and its ADR-029 callback typedef both read this one spelling,
 * so the two cannot disagree. A typedef names no parameter, so `name` is empty
 * there.
 */
class FunctionTypeParameter {
  static spell(cType: string, isReadOnly: boolean, name: string): string {
    const pointer = isReadOnly ? "*const " : "*";
    return `${cType} ${pointer}${name}`.trimEnd();
  }
}

export default FunctionTypeParameter;
