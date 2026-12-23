#ifndef ARGV_H
#define ARGV_H
/* A pointer to a pointer, with its `const` at each level in turn */
typedef void (*argv_handler_t)(char * const *argv);
void install(argv_handler_t handler);
void c_other(const char **argv);
void c_both(const char * const *argv);
void c_int(int * const *argv);
void c_inner_only(char * const * const argv);
#endif
