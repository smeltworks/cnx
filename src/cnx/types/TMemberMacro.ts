/**
 * What an object-like macro a file sees does to a struct member it names,
 * where the compiler expands it and a header's reading does not (Devin,
 * #2746). In force where the member is declared, it `renames` the member to
 * `name`, when it expands to one name no macro defines (`#define FIELD_NAME
 * value`), and `reshapes` it for any other expansion (`#define SLOTS
 * slots[4]`), which may change its type, its count or its length as well.
 * Defined only after the member, it `hides` it: the member is declared as
 * written, and every use of its name in the file expands, so no program
 * names it.
 */
type TMemberMacro =
  | { readonly effect: "renames"; readonly name: string }
  | { readonly effect: "reshapes" }
  | { readonly effect: "hides" };

export default TMemberMacro;
