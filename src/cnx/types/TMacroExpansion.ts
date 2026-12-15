/**
 * How a `.cnx` file's compile expanded a name in a header's own code (Devin,
 * #2746): at every use the header writes, or at some of them -- a macro
 * defined between two of its uses, or one whose expansion writes the name.
 * A name the compile expanded at no use has no entry: no macro was in force
 * where the header writes it, whatever the file defines later.
 */
type TMacroExpansion = "everywhere" | "in-part";

export default TMacroExpansion;
