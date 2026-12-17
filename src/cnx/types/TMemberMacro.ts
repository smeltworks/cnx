/**
 * What an object-like macro a file sees does to a struct member it names,
 * where the compiler expands it and a header's reading does not (Devin,
 * #2746). In force where the member is declared, it `renames` the member to
 * `name`, when it expands to one name no macro defines (`#define FIELD_NAME
 * value`), and `reshapes` it for any other expansion (`#define SLOTS
 * slots[4]`), which may change its type, its count or its length as well.
 * Defined only after the member, it `hides` it: the member is declared as
 * written, and every use of its name in the file expands, so no program
 * names it. An expansion that can hold the macro's own name again (`#define
 * LEVEL LEVEL[4]`, or through another macro) leaves the name in the
 * compiler's text either way, so whether it was in force at the member is
 * `unknown`, and so what the member is.
 */
type TMemberMacro =
  | { readonly effect: "renames"; readonly name: string }
  | { readonly effect: "reshapes" }
  | { readonly effect: "hides" }
  | { readonly effect: "unknown" };

export default TMemberMacro;
