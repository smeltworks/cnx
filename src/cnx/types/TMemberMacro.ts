/**
 * What an object-like macro a file sees does to a struct member it names,
 * where the compiler expands it and a header's reading does not (Devin,
 * #2746): `renames` the member, when it expands to one name no macro defines
 * (`#define FIELD_NAME value`); `reshapes` it, for any other expansion
 * (`#define SLOTS slots[4]`), which may change its type, its count or its
 * length as well.
 */
type TMemberMacro = "renames" | "reshapes";

export default TMemberMacro;
