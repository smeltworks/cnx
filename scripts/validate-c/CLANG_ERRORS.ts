/**
 * Warnings of clang that say a file is wrong, each with a line of code that
 * gets it. GCC, with the test runner's `-Werror`, refuses every line as C++,
 * and all but the last one as C.
 *
 * Which of them clang calls an error by itself depends on its version: a call
 * of an undeclared function is one from 16 on. `ClangArguments` makes all of
 * them errors, and `ClangTidyControl` checks on every run that they are.
 */
const CLANG_ERRORS: Readonly<Record<string, string>> = {
  "implicit-function-declaration": "int call(void) { return undeclared(); }",
  "implicit-int": "static typeless;",
  "int-conversion": 'int address = "text";',
  "incompatible-pointer-types": "short number; int *other = &number;",
  "incompatible-pointer-types-discards-qualifiers":
    "const int fixed = 1; int *writable = &fixed;",
  "incompatible-function-pointer-types":
    "void plain(void); int (*function)(int) = plain;",
  "return-type": "int nothing(void) { }",
};

export default CLANG_ERRORS;
