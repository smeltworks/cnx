/**
 * Warnings of clang that say a file is wrong, each with code that gets it. The
 * GCC of every target, with the test runner's `-Werror`, refuses that code in
 * both languages. `return-type` is the exception: GCC accepts it as C, and
 * version 7, which is the AVR's, accepts it as C++ too.
 *
 * Which of them clang calls an error by itself depends on its version: a call
 * of an undeclared function is one from 16 on. `ClangArguments` makes all of
 * them errors, and `ClangTidyControl` checks on every run that they are.
 *
 * These are not all the faults that GCC refuses and clang only warns about. A
 * struct that is declared in a parameter list, for example, passes this check.
 * Which other warnings should count is #1126.
 */
const CLANG_ERRORS: Readonly<Record<string, string>> = {
  "implicit-function-declaration": "int call(void) { return undeclared(); }",
  "implicit-int": "static number;",
  "int-conversion": 'int address = "text";',
  "incompatible-pointer-types": "short number; int *other = &number;",
  "incompatible-pointer-types-discards-qualifiers":
    "const int fixed = 1; int *writable = &fixed;",
  "incompatible-function-pointer-types":
    "void plain(void); int (*function)(int) = plain;",
  "return-type": "int nothing(void) { }",
  "compare-distinct-pointer-types":
    "int same(short *a, long *b) { return a == b; }",
  "pointer-integer-compare": "int is(short *a) { return a == 5; }",
  "pointer-type-mismatch":
    "void *either(int first, short *a, long *b) { return first ? a : b; }",
  "conditional-type-mismatch":
    "short *either(int first, short *a) { return first ? a : 5; }",
  "pointer-to-int-cast": "char low(int *a) { return (char)a; }",
  "int-to-pointer-cast": "int *at(char a) { return (int *)a; }",
  "constant-conversion": "unsigned char level = 300;",
  "excess-initializers": "int two[2] = {1, 2, 3};",
  "extern-initializer": "extern int level = 1;",
  "undefined-internal":
    "static int missing(void); int call(void) { return missing(); }",
  "macro-redefined": "#define LIMIT 1\n#define LIMIT 2",
};

export default CLANG_ERRORS;
