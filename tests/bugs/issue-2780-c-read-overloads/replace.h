#ifndef REPLACE_H
#define REPLACE_H
#include <stdint.h>

/* #2780: a C++ run reaches replace(Callback*) for one argument; the first
   declaration takes two */
typedef int32_t (*Callback)(int32_t code);

int32_t replace_report(int32_t code);
int32_t replace(int32_t first, int32_t second);
int32_t replace(Callback *slot);

#endif
